import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { TelegramService } from '@/infrastructure/telegram/telegram.service';

export type MonitorCheckTrigger = 'manual_all' | 'manual_site' | 'scheduled';

export interface SiteCheckSummary {
  siteId: string;
  siteName: string;
  url: string;
  score: number;
  issueCount: number;
  alertCount: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatDateTr(date: Date): string {
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function triggerLabel(trigger: MonitorCheckTrigger): string {
  if (trigger === 'manual_all') return 'Manuel — tüm siteler';
  if (trigger === 'manual_site') return 'Manuel — tek site';
  return 'Otomatik zamanlayıcı';
}

function severityEmoji(severity: string): string {
  return severity === 'CRITICAL' ? '🔴' : '🟡';
}

@Injectable()
export class MonitorTelegramReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  async resolveChatId(organizationId: string): Promise<string | undefined> {
    const config = await this.prisma.monitorTelegramConfig.findUnique({
      where: { organizationId },
    });
    if (config?.enabled && config.chatId.trim()) return config.chatId.trim();
    if (config && !config.enabled) return undefined;
    return this.telegram.getDefaultChatId();
  }

  async isEnabledForOrganization(organizationId: string): Promise<boolean> {
    if (!this.telegram.isGloballyEnabled() || !this.telegram.isBotConfigured()) return false;
    const chatId = await this.resolveChatId(organizationId);
    return Boolean(chatId);
  }

  getPublicConfig() {
    return {
      botConfigured: this.telegram.isBotConfigured(),
      globallyEnabled: this.telegram.isGloballyEnabled(),
      defaultChatId: this.telegram.getDefaultChatId() ?? '',
    };
  }

  async getOrganizationConfig(organizationId: string) {
    const config = await this.prisma.monitorTelegramConfig.findUnique({
      where: { organizationId },
    });
    const publicConfig = this.getPublicConfig();
    const chatId = config?.chatId ?? publicConfig.defaultChatId;

    return {
      enabled: config?.enabled ?? true,
      chatId,
      botConfigured: publicConfig.botConfigured,
      globallyEnabled: publicConfig.globallyEnabled,
      configured: await this.isEnabledForOrganization(organizationId),
    };
  }

  async sendCheckReport(
    organizationId: string,
    trigger: MonitorCheckTrigger,
    siteSummaries: SiteCheckSummary[],
  ) {
    if (!(await this.isEnabledForOrganization(organizationId))) {
      return { sent: false, reason: 'telegram_disabled' as const };
    }

    const chatId = await this.resolveChatId(organizationId);
    if (!chatId) {
      return { sent: false, reason: 'no_chat_id' as const };
    }

    const [organization, activeAlerts] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { name: true },
      }),
      this.prisma.monitorAlert.findMany({
        where: { monitorSite: { organizationId }, isActive: true },
        orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
        take: 12,
        include: {
          monitorSite: { select: { name: true, url: true } },
        },
      }),
    ]);

    const avgScore =
      siteSummaries.length > 0
        ? Math.round(siteSummaries.reduce((sum, s) => sum + s.score, 0) / siteSummaries.length)
        : 100;
    const totalIssues = siteSummaries.reduce((sum, s) => sum + s.issueCount, 0);
    const hasProblems = activeAlerts.length > 0 || totalIssues > 0;

    const lines: string[] = [];
    lines.push('<b>🔍 AdSphere Monitor</b>');
    lines.push(`<b>${hasProblems ? '⚠️ Sorun tespit edildi' : '✅ Kontrol temiz'}</b>`);
    lines.push('');
    lines.push(`📅 ${formatDateTr(new Date())}`);
    lines.push(`🏥 ${escapeHtml(organization?.name ?? 'Organizasyon')}`);
    lines.push(`🔧 ${triggerLabel(trigger)}`);
    lines.push('');
    lines.push(`📊 Ortalama skor: <b>${avgScore}/100</b>`);
    lines.push(`🌐 Kontrol edilen site: <b>${siteSummaries.length}</b>`);
    lines.push(`🚨 Aktif uyarı: <b>${activeAlerts.length}</b>`);

    if (siteSummaries.length > 0) {
      lines.push('');
      lines.push('<b>── Site özeti ──</b>');
      for (const site of siteSummaries) {
        const statusIcon = site.issueCount > 0 || site.alertCount > 0 ? '⚠️' : '✅';
        lines.push(
          `${statusIcon} <b>${escapeHtml(site.siteName)}</b> — Skor ${site.score} — ${site.alertCount} uyarı`,
        );
        lines.push(`   ${escapeHtml(site.url)}`);
      }
    }

    if (activeAlerts.length > 0) {
      lines.push('');
      lines.push(`<b>── Aktif uyarılar (${activeAlerts.length}) ──</b>`);
      for (const alert of activeAlerts.slice(0, 8)) {
        lines.push(`${severityEmoji(String(alert.severity))} <b>${escapeHtml(alert.title)}</b>`);
        lines.push(`   ${escapeHtml(alert.monitorSite.name)}`);
        if (alert.landingPageUrl) {
          lines.push(`   ${escapeHtml(String(alert.landingPageUrl))}`);
        }
      }
      if (activeAlerts.length > 8) {
        lines.push(`… ve ${activeAlerts.length - 8} uyarı daha`);
      }
    } else {
      lines.push('');
      lines.push('✅ Aktif uyarı yok — tüm kontroller başarılı görünüyor.');
    }

    const result = await this.telegram.sendMessage(chatId, lines.join('\n'));
    return { sent: result.ok, reason: result.ok ? undefined : result.error, messageId: result.messageId };
  }

  async sendTestMessage(organizationId: string) {
    if (!this.telegram.isBotConfigured()) {
      return { sent: false, error: 'TELEGRAM_BOT_TOKEN ayarlanmamış' };
    }
    if (!this.telegram.isGloballyEnabled()) {
      return { sent: false, error: 'MONITOR_TELEGRAM_ENABLED=false' };
    }

    const chatId = await this.resolveChatId(organizationId);
    if (!chatId) {
      return { sent: false, error: 'Telegram chat ID ayarlanmamış' };
    }

    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });

    const text = [
      '<b>✅ AdSphere Monitor — Test</b>',
      '',
      `🏥 ${escapeHtml(org?.name ?? 'Organizasyon')}`,
      '📡 Telegram bildirimleri çalışıyor.',
      '',
      'Manuel kontrol sonrası bu gruba durum raporu gönderilecek.',
    ].join('\n');

    const result = await this.telegram.sendMessage(chatId, text);
    return { sent: result.ok, error: result.error, messageId: result.messageId };
  }
}
