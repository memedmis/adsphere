import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { MonitorController } from './monitor.controller';
import { MonitorService } from './monitor.service';
import { MonitorProcessor } from './monitor.processor';
import { MonitorSchedulerService } from './monitor.scheduler';
import { MonitorCronService } from './services/monitor-cron.service';
import { MONITOR_QUEUE } from './monitor.constants';
import { CommonModule } from '../common/common.module';
import { MonitorSiteRepository } from './repositories/monitor-site.repository';
import { HealthCheckService } from './services/health-check.service';
import { TagValidationService } from './services/tag-validation.service';
import { ConsentService } from './services/consent.service';
import { LandingPageService } from './services/landing-page.service';
import { MonitorDiscoveryService } from './services/monitor-discovery.service';
import { PageSpeedService } from './services/pagespeed.service';
import { PlaywrightService } from './services/playwright.service';
import { ScreenshotService } from './services/screenshot.service';
import { MonitorNotificationService } from './services/monitor-notification.service';
import { MonitorTelegramReportService } from './services/monitor-telegram-report.service';
import { MonitorTelegramBotService } from './services/monitor-telegram-bot.service';
import { MonitorAlertSyncService } from './services/monitor-alert-sync.service';
import { PageContextBuilder } from './checkers/page-context.builder';
import { CheckerRunnerService } from './checkers/checker-runner.service';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';
import { TelegramModule } from '@/infrastructure/telegram/telegram.module';

const queueImports = isRedisEnabled() ? [BullModule.registerQueue({ name: MONITOR_QUEUE })] : [];
const workerProviders = isRedisEnabled() ? [MonitorProcessor, MonitorSchedulerService] : [];

@Module({
  imports: [...queueImports, CommonModule, TelegramModule],
  controllers: [MonitorController],
  providers: [
    MonitorService,
    MonitorSiteRepository,
    HealthCheckService,
    TagValidationService,
    ConsentService,
    LandingPageService,
    MonitorDiscoveryService,
    PlaywrightService,
    PageSpeedService,
    ScreenshotService,
    MonitorNotificationService,
    MonitorTelegramReportService,
    MonitorTelegramBotService,
    MonitorCronService,
    MonitorAlertSyncService,
    PageContextBuilder,
    CheckerRunnerService,
    ...workerProviders,
  ],
  exports: [MonitorService],
})
export class MonitorModule {}
