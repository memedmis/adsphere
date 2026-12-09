import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { MonitorService } from '../monitor.service';

/** Redis yokken saatlik otomatik monitor taraması (Telegram'a yalnızca rapor gider). */
@Injectable()
export class MonitorCronService {
  private readonly logger = new Logger(MonitorCronService.name);
  private running = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly monitorService: MonitorService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async runHourlyCheck() {
    if (this.configService.get<string>('MONITOR_CRON_ENABLED') === 'false') return;
    if (this.configService.get<string>('MONITOR_TELEGRAM_ENABLED') !== 'true') return;

    const organizationId =
      this.configService.get<string>('TELEGRAM_ORGANIZATION_ID')?.trim() ||
      this.configService.get<string>('QUOTE_SYNC_ORGANIZATION_ID')?.trim();
    if (!organizationId) return;

    if (this.running) {
      this.logger.warn('Saatlik monitor taraması atlandı — önceki tarama hâlâ çalışıyor');
      return;
    }

    this.running = true;
    this.logger.log(`Saatlik monitor taraması başladı (org: ${organizationId})`);

    try {
      const result = await this.monitorService.triggerCheckAllForBot(organizationId);
      this.logger.log(
        `Saatlik tarama bitti: ${(result.results[0] as { urlsChecked?: number })?.urlsChecked ?? 0} URL, telegram=${result.telegram?.sent ? 'gönderildi' : 'yok'}`,
      );
    } catch (err) {
      this.logger.warn(`Saatlik tarama hatası: ${err instanceof Error ? err.message : err}`);
    } finally {
      this.running = false;
    }
  }
}
