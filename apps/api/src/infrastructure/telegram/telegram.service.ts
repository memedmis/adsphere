import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface TelegramSendResult {
  ok: boolean;
  error?: string;
  messageId?: number;
}

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  constructor(private readonly configService: ConfigService) {}

  isGloballyEnabled(): boolean {
    return this.configService.get<string>('MONITOR_TELEGRAM_ENABLED') === 'true';
  }

  isBotConfigured(): boolean {
    return Boolean(this.configService.get<string>('TELEGRAM_BOT_TOKEN')?.trim());
  }

  async sendMessage(chatId: string, text: string): Promise<TelegramSendResult> {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN')?.trim();
    if (!token) {
      return { ok: false, error: 'TELEGRAM_BOT_TOKEN ayarlanmamış' };
    }
    if (!chatId?.trim()) {
      return { ok: false, error: 'Telegram chat ID ayarlanmamış' };
    }

    const payload = text.length > 4096 ? `${text.slice(0, 4090)}…` : text;

    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId.trim(),
          text: payload,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(15000),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        description?: string;
        result?: { message_id?: number };
      };

      if (!response.ok || !data.ok) {
        const error = data.description ?? `HTTP ${response.status}`;
        this.logger.warn(`Telegram send failed: ${error}`);
        return { ok: false, error };
      }

      return { ok: true, messageId: data.result?.message_id };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Telegram bağlantı hatası';
      this.logger.warn(`Telegram send error: ${error}`);
      return { ok: false, error };
    }
  }

  getDefaultChatId(): string | undefined {
    const chatId = this.configService.get<string>('TELEGRAM_CHAT_ID')?.trim();
    return chatId || undefined;
  }

  isPollingEnabled(): boolean {
    return this.configService.get<string>('TELEGRAM_BOT_POLLING') !== 'false';
  }

  private getToken(): string | undefined {
    return this.configService.get<string>('TELEGRAM_BOT_TOKEN')?.trim() || undefined;
  }

  private async apiCall<T>(method: string, body?: Record<string, unknown>): Promise<T | null> {
    const token = this.getToken();
    if (!token) return null;
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30000),
      });
      return (await response.json()) as T;
    } catch (err) {
      this.logger.warn(`Telegram API ${method} failed: ${err instanceof Error ? err.message : err}`);
      return null;
    }
  }

  async deleteWebhook(dropPending = true): Promise<void> {
    await this.apiCall('deleteWebhook', { drop_pending_updates: dropPending });
  }

  async setBotCommands(dropPending = true): Promise<void> {
    await this.deleteWebhook(dropPending);
    await this.apiCall('setMyCommands', {
      commands: [
        { command: 'durum', description: 'Monitor durum özeti' },
        { command: 'kontrol', description: 'Manuel site kontrolü çalıştır' },
        { command: 'help', description: 'Komut listesi' },
      ],
    });
  }

  /** Bekleyen eski mesajları işlemeden temizler; bir sonraki offset döner. */
  async drainPendingUpdates(): Promise<number> {
    const pending = await this.apiCall<{ ok?: boolean; result?: TelegramUpdate[] }>('getUpdates', {
      offset: -1,
      timeout: 0,
      allowed_updates: ['message'],
    });
    const updates = pending?.ok ? (pending.result ?? []) : [];
    if (updates.length === 0) return 0;
    const next = updates[updates.length - 1]!.update_id + 1;
    await this.apiCall('getUpdates', {
      offset: next,
      timeout: 0,
      allowed_updates: ['message'],
    });
    this.logger.log(`${updates.length} bekleyen Telegram mesajı restart sonrası yok sayıldı`);
    return next;
  }

  async getUpdates(offset: number): Promise<TelegramUpdate[]> {
    const data = await this.apiCall<{ ok?: boolean; result?: TelegramUpdate[] }>('getUpdates', {
      offset,
      timeout: 25,
      allowed_updates: ['message'],
    });
    return data?.ok ? (data.result ?? []) : [];
  }
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    date?: number;
    text?: string;
    chat: { id: number; type: string; title?: string };
    from?: { id: number; username?: string; first_name?: string };
  };
}
