import { Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import { OfflineConversionStatus } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { PermissionsGuard } from '@/infrastructure/rbac/permissions.guard';
import { RequirePermission } from '@/infrastructure/rbac/permissions';
import { MetricsService } from './metrics.service';

@Controller('observability')
@UseGuards(PermissionsGuard)
export class MetricsController {
  constructor(
    private readonly metrics: MetricsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4')
  @RequirePermission('ops:read')
  async prometheus() {
    await this.refreshLiveGauges();
    return this.metrics.renderPrometheus();
  }

  @Get('metrics.json')
  @RequirePermission('ops:read')
  async json(@Query('organizationId') organizationId?: string) {
    await this.refreshLiveGauges(organizationId);
    return this.metrics.snapshot();
  }

  /** Point-in-time gauges pulled straight from the DB — cheaper than maintaining
   * counters that could drift from reality (e.g. queue backlog shrinks/grows outside
   * of any single process instance). */
  private async refreshLiveGauges(organizationId?: string) {
    const scope = organizationId ? { organizationId } : {};
    const [queueSize, dlqCount, snapshotCount, pendingOutbox] = await Promise.all([
      this.prisma.offlineConversion.count({
        where: { ...scope, status: { in: [OfflineConversionStatus.PENDING, OfflineConversionStatus.RETRYING] } },
      }),
      this.prisma.offlineConversion.count({ where: { ...scope, status: OfflineConversionStatus.DEAD_LETTER } }),
      this.prisma.attributionSnapshot.count({ where: scope }),
      this.prisma.outboxEvent.count({ where: { processedAt: null } }),
    ]);
    this.metrics.setGauge('offline_conversion_queue_size', queueSize);
    this.metrics.setGauge('offline_conversion_dlq_count', dlqCount);
    this.metrics.setGauge('attribution_snapshot_count', snapshotCount);
    this.metrics.setGauge('outbox_pending_count', pendingOutbox);
  }
}
