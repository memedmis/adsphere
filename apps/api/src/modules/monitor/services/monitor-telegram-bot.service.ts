import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { TelegramService } from '@/infrastructure/telegram/telegram.service';
import { MonitorService } from '../monitor.service';

const COMMAND_MAX_AGE_SEC = 180;
const LOCK_FILE = path.join(os.tmpdir(), 'adsphere-telegram-bot.lock');

@Injectable()
export class MonitorTelegramBotService implements OnModuleDestroy {
  private readonly logger = new Logger(MonitorTelegramBotService.name);
  private offset = 0;
  private running = false;
  private started = false;
  private ownsLock = false;
  private pollTimer?: ReturnType<typeof setTimeout>;
  private readonly processedUpdateIds = new Set<number>();
  private readonly activeKontrolByOrg = new Set<string>();

  constructor(
    private readonly configService: ConfigService,
    private readonly telegram: TelegramService,
    private readonly prisma: PrismaService,
    private readonly monitorService: MonitorService,
  ) {}

  /** Yalnızca API portu dinlemeye başladıktan sonra çağrılır (çift polling önlenir). */
  async start(): Promise<void> {
    if (this.started) return;
    if (!this.telegram.isGloballyEnabled() || !this.telegram.isBotConfigured()) {
      this.logger.log('Telegram bot komutları kapalı (MONITOR_TELEGRAM_ENABLED veya token yok)');
      return;
    }
    if (!this.telegram.isPollingEnabled()) {
      this.logger.log('Telegram polling kapalı (TELEGRAM_BOT_POLLING=false)');
      return;
    }

    if (!this.acquirePollLock()) {
      this.logger.warn('Telegram polling atlandı — başka bir API süreci zaten dinliyor');
      return;
    }

    this.started = true;
    await this.telegram.setBotCommands(true);
    this.offset = await this.telegram.drainPendingUpdates();
    this.running = true;
    this.logger.log('Telegram bot komutları aktif: /durum, /kontrol, /help');
    void this.pollLoop();
  }

  private acquirePollLock(): boolean {
    try {
      if (fs.existsSync(LOCK_FILE)) {
        const raw = fs.readFileSync(LOCK_FILE, 'utf8').trim();
        const oldPid = Number.parseInt(raw, 10);
        if (Number.isFinite(oldPid) && oldPid > 0) {
          try {
            process.kill(oldPid, 0);
            return false;
          } catch {
            fs.unlinkSync(LOCK_FILE);
          }
        }
      }
      fs.writeFileSync(LOCK_FILE, String(process.pid), { flag: 'wx' });
      this.ownsLock = true;
      return true;
    } catch {
      return false;
    }
  }

  private releasePollLock() {
    if (!this.ownsLock) return;
    try {
      if (fs.existsSync(LOCK_FILE)) {
        const raw = fs.readFileSync(LOCK_FILE, 'utf8').trim();
        if (raw === String(process.pid)) fs.unlinkSync(LOCK_FILE);
      }
    } catch {
      /* ignore */
    }
    this.ownsLock = false;
  }
  onModuleDestroy() {
    this.running = false;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.releasePollLock();
  }

  private async pollLoop() {
    while (this.running) {
      let updateCount = 0;
      try {
        const updates = await this.telegram.getUpdates(this.offset);
        updateCount = updates.length;
        for (const update of updates) {
          this.offset = update.update_id + 1;
          await this.handleUpdate(update);
        }
      } catch (err) {
        this.logger.warn(`Telegram poll error: ${err instanceof Error ? err.message : err}`);
      }
      await new Promise((r) => {
        this.pollTimer = setTimeout(r, updateCount > 0 ? 500 : 1500);
      });
    }
  }

  private async handleUpdate(update: import('@/infrastructure/telegram/telegram.service').TelegramUpdate) {
    if (this.processedUpdateIds.has(update.update_id)) return;
    this.processedUpdateIds.add(update.update_id);
    if (this.processedUpdateIds.size > 500) {
      const oldest = this.processedUpdateIds.values().next().value;
      if (oldest !== undefined) this.processedUpdateIds.delete(oldest);
    }

    const message = update.message;
    if (!message?.text) return;

    const messageAgeSec = message.date ? Math.floor(Date.now() / 1000) - message.date : 0;
    if (messageAgeSec > COMMAND_MAX_AGE_SEC) {
      this.logger.debug(`Eski Telegram komutu yok sayıldı (${messageAgeSec}s): ${message.text}`);
      return;
    }

    const chatId = String(message.chat.id);
    if (!(await this.isAllowedChat(chatId))) {
      await this.telegram.sendMessage(chatId, '⛔ Bu bot yalnızca yetkili grupta kullanılabilir.');
      return;
    }

    const command = message.text.trim().split(/\s+/)[0].toLowerCase().replace(/@\w+$/, '');

    switch (command) {
      case '/durum':
        await this.handleDurum(chatId);
        break;
      case '/kontrol':
        await this.handleKontrol(chatId);
        break;
      case '/start':
      case '/help':
        await this.handleHelp(chatId);
        break;
      default:
        break;
    }
  }

  private async handleHelp(chatId: string) {
    await this.telegram.sendMessage(
      chatId,
      [
        '<b>AdSphere Monitor Bot</b>',
        '',
        '/durum — Aktif uyarılar ve site skorları',
        '/kontrol — Tüm landing URL\'lerini tarar ve rapor gönderir',
        '/help — Bu mesaj',
      ].join('\n'),
    );
  }

  private async handleDurum(chatId: string) {
    const organizationId = await this.resolveOrganizationId(chatId);
    if (!organizationId) {
      await this.telegram.sendMessage(chatId, '⚠️ Organizasyon eşleşmesi bulunamadı.');
      return;
    }

    const text = await this.monitorService.buildTelegramStatusMessage(organizationId);
    await this.telegram.sendMessage(chatId, text);
  }

  private async handleKontrol(chatId: string) {
    const organizationId = await this.resolveOrganizationId(chatId);
    if (!organizationId) {
      await this.telegram.sendMessage(chatId, '⚠️ Organizasyon eşleşmesi bulunamadı.');
      return;
    }

    if (this.activeKontrolByOrg.has(organizationId)) {
      await this.telegram.sendMessage(
        chatId,
        '⏳ Zaten bir kontrol çalışıyor. Bitince rapor otomatik gönderilecek.',
      );
      return;
    }

    this.activeKontrolByOrg.add(organizationId);
    await this.telegram.sendMessage(
      chatId,
      [
        '⏳ <b>Kontrol başlatıldı…</b>',
        'Landing keşfi ve 122 maddelik denetim çalışıyor.',
        '',
        '⏱ Tahmini süre: <b>5–15 dk</b> (sayfa sayısına göre, max 50 URL)',
      ].join('\n'),
    );

    try {
      const result = await this.monitorService.triggerCheckAllForBot(organizationId);
      if (!result.telegram?.sent) {
        await this.telegram.sendMessage(
          chatId,
          result.message ?? 'Kontrol tamamlandı ancak rapor gönderilemedi.',
        );
      }
    } catch (err) {
      await this.telegram.sendMessage(
        chatId,
        `❌ Kontrol hatası: ${err instanceof Error ? err.message : 'Bilinmeyen hata'}`,
      );
    } finally {
      this.activeKontrolByOrg.delete(organizationId);
    }
  }
  private async isAllowedChat(chatId: string): Promise<boolean> {
    const defaultChat = this.telegram.getDefaultChatId();
    if (defaultChat && defaultChat === chatId) return true;

    const config = await this.prisma.monitorTelegramConfig.findFirst({
      where: { chatId, enabled: true },
    });
    return Boolean(config);
  }

  private async resolveOrganizationId(chatId: string): Promise<string | undefined> {
    const byChat = await this.prisma.monitorTelegramConfig.findFirst({
      where: { chatId, enabled: true },
      select: { organizationId: true },
    });
    if (byChat) return byChat.organizationId;

    const fromEnv =
      this.configService.get<string>('TELEGRAM_ORGANIZATION_ID')?.trim() ||
      this.configService.get<string>('QUOTE_SYNC_ORGANIZATION_ID')?.trim();
    if (fromEnv) return fromEnv;

    const site = await this.prisma.monitorSite.findFirst({
      orderBy: { createdAt: 'asc' },
      select: { organizationId: true },
    });
    return site?.organizationId;
  }
}
