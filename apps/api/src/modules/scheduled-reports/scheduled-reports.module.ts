import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ScheduledReportsController } from './scheduled-reports.controller';
import { ScheduledReportsService } from './scheduled-reports.service';
import { ScheduledReportsProcessor } from './scheduled-reports.processor';
import { ScheduledReportsSchedulerService } from './scheduled-reports-scheduler.service';
import { SCHEDULED_REPORTS_QUEUE } from './scheduled-reports.constants';
import { CommonModule } from '../common/common.module';
import { ReportsModule } from '../reports/reports.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';

const queueImports = isRedisEnabled()
  ? [BullModule.registerQueue({ name: SCHEDULED_REPORTS_QUEUE })]
  : [];
const workerProviders = isRedisEnabled()
  ? [ScheduledReportsProcessor, ScheduledReportsSchedulerService]
  : [];

@Module({
  imports: [CommonModule, ReportsModule, NotificationsModule, ...queueImports],
  controllers: [ScheduledReportsController],
  providers: [ScheduledReportsService, ...workerProviders],
})
export class ScheduledReportsModule {}
