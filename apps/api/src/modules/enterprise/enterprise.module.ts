import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { EnterpriseController } from './enterprise.controller';
import { JobsService } from './services/jobs.service';
import { SyncHistoryService } from './services/sync-history.service';
import { ApiMonitorService } from './services/api-monitor.service';
import { DbMonitorService } from './services/db-monitor.service';
import { SecurityCenterService } from './services/security-center.service';
import { LogManagementService } from './services/log-management.service';
import { ErrorCenterService } from './services/error-center.service';
import { PerformanceAnalyzerService } from './services/performance-analyzer.service';
import { BackupService } from './services/backup.service';
import { FileStorageService } from './services/file-storage.service';
import { ProductionInfoService } from './services/production-info.service';
import { CommonModule } from '../common/common.module';
import { SYNC_QUEUE } from '../sync/sync.constants';
import { AI_QUEUE } from '../ai/ai.constants';
import { SCHEDULED_REPORTS_QUEUE } from '../scheduled-reports/scheduled-reports.constants';
import { PermissionsGuard } from '@/infrastructure/rbac/permissions.guard';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';

const queueImports = isRedisEnabled()
  ? [
      BullModule.registerQueue(
        { name: SYNC_QUEUE },
        { name: AI_QUEUE },
        { name: SCHEDULED_REPORTS_QUEUE },
      ),
    ]
  : [];

@Module({
  imports: [CommonModule, ...queueImports],
  controllers: [EnterpriseController],
  providers: [
    JobsService,
    SyncHistoryService,
    ApiMonitorService,
    DbMonitorService,
    SecurityCenterService,
    LogManagementService,
    ErrorCenterService,
    PerformanceAnalyzerService,
    BackupService,
    FileStorageService,
    ProductionInfoService,
    PermissionsGuard,
  ],
})
export class EnterpriseModule {}
