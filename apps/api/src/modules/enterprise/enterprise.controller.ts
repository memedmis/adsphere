import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  StreamableFile,
} from '@nestjs/common';
import { ErrorStatus, LogCategory } from '@prisma/client';
import { JobsService } from './services/jobs.service';
import { SyncHistoryService } from './services/sync-history.service';
import { ApiMonitorService } from './services/api-monitor.service';
import { DbMonitorService } from './services/db-monitor.service';
import { SecurityCenterService } from './services/security-center.service';
import { LogManagementService } from './services/log-management.service';
import { ErrorCenterService } from './services/error-center.service';
import { PerformanceAnalyzerService } from './services/performance-analyzer.service';
import { BackupService } from './services/backup.service';
import { ProductionInfoService } from './services/production-info.service';
import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { RequirePermission } from '@/infrastructure/rbac/permissions';
import { PermissionsGuard } from '@/infrastructure/rbac/permissions.guard';

@Controller('enterprise')
@UseGuards(PermissionsGuard)
export class EnterpriseController {
  constructor(
    private readonly jobsService: JobsService,
    private readonly syncHistoryService: SyncHistoryService,
    private readonly apiMonitorService: ApiMonitorService,
    private readonly dbMonitorService: DbMonitorService,
    private readonly securityCenterService: SecurityCenterService,
    private readonly logManagementService: LogManagementService,
    private readonly errorCenterService: ErrorCenterService,
    private readonly performanceAnalyzerService: PerformanceAnalyzerService,
    private readonly backupService: BackupService,
    private readonly productionInfoService: ProductionInfoService,
    private readonly cacheService: EnterpriseCacheService,
  ) {}

  @Get('cache/config')
  @RequirePermission('ops:read')
  getCacheConfig() {
    return { ttlSeconds: this.cacheService.getTtlSeconds() };
  }

  @Get('jobs')
  @RequirePermission('ops:read')
  getJobs() {
    return this.jobsService.getDashboard();
  }

  @Post('jobs/:queueName/:jobId/retry')
  @RequirePermission('ops:write')
  retryJob(@Param('queueName') queueName: string, @Param('jobId') jobId: string) {
    return this.jobsService.retryJob(queueName, jobId);
  }

  @Post('jobs/:queueName/:jobId/cancel')
  @RequirePermission('ops:write')
  cancelJob(@Param('queueName') queueName: string, @Param('jobId') jobId: string) {
    return this.jobsService.cancelJob(queueName, jobId);
  }

  @Get('sync-history/:organizationId')
  @RequirePermission('ops:read')
  syncHistory(
    @Param('organizationId') organizationId: string,
    @Query('cursor') cursor: string | undefined,
    @Query('pageSize') pageSize: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.syncHistoryService.list(
      organizationId,
      user.id,
      1,
      pageSize ? parseInt(pageSize, 10) : 25,
      cursor,
    );
  }

  @Get('sync-history/:organizationId/:syncLogId')
  @RequirePermission('ops:read')
  syncDetail(
    @Param('organizationId') organizationId: string,
    @Param('syncLogId') syncLogId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.syncHistoryService.detail(syncLogId, organizationId, user.id);
  }

  @Get('api-health')
  @RequirePermission('ops:read')
  apiHealth() {
    return this.apiMonitorService.checkAll();
  }

  @Get('api-health/latest')
  @RequirePermission('ops:read')
  apiHealthLatest() {
    return this.apiMonitorService.getLatest();
  }

  @Get('db-health')
  @RequirePermission('ops:read')
  dbHealth() {
    return this.dbMonitorService.getStats();
  }

  @Get('security/:organizationId')
  @RequirePermission('security:read')
  security(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.securityCenterService.getOverview(organizationId, user.id);
  }

  @Get('logs')
  @RequirePermission('ops:read')
  logs(
    @Query('category') category: LogCategory | undefined,
    @Query('search') search: string | undefined,
    @Query('cursor') cursor: string | undefined,
  ) {
    return this.logManagementService.list({ category, search, cursor });
  }

  @Get('logs/export')
  @RequirePermission('ops:read')
  async exportLogs(@Query('category') category: LogCategory | undefined) {
    const logs = await this.logManagementService.exportLogs(category);
    const buffer = Buffer.from(JSON.stringify(logs, null, 2), 'utf-8');
    return new StreamableFile(buffer, {
      type: 'application/json',
      disposition: 'attachment; filename="app-logs.json"',
    });
  }

  @Get('errors')
  @RequirePermission('ops:read')
  errors(@Query('status') status: ErrorStatus | undefined, @Query('page') page?: string) {
    return this.errorCenterService.list(status, page ? parseInt(page, 10) : 1);
  }

  @Patch('errors/:id/status')
  @RequirePermission('ops:write')
  updateErrorStatus(@Param('id') id: string, @Body('status') status: ErrorStatus) {
    return this.errorCenterService.resolve(id, status);
  }

  @Get('performance')
  @RequirePermission('ops:read')
  performance() {
    return this.performanceAnalyzerService.getMetrics();
  }

  @Post('backup')
  @RequirePermission('backup:write')
  createBackup(
    @CurrentUser() user: RequestUser,
    @Body('organizationId') organizationId?: string,
  ) {
    return this.backupService.createBackup(user.id, organizationId);
  }

  @Get('backup/history')
  @RequirePermission('backup:write')
  backupHistory(
    @CurrentUser() user: RequestUser,
    @Query('organizationId') organizationId?: string,
  ) {
    return this.backupService.listHistory(organizationId, user.id);
  }

  @Post('backup/:backupId/restore')
  @RequirePermission('backup:write')
  restoreBackup(@Param('backupId') backupId: string, @CurrentUser() user: RequestUser) {
    return this.backupService.restore(backupId, user.id);
  }

  @Get('production')
  @RequirePermission('ops:read')
  productionInfo() {
    return this.productionInfoService.getInfo();
  }
}
