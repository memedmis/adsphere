import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OfflineConversionsService } from './offline-conversions.service';

/**
 * Safety-net sweep: re-enqueues RETRYING rows whose `nextRetryAt` has elapsed.
 * Needed because a delayed BullMQ job can be lost if Redis is restarted, and
 * is the *only* retry mechanism when Redis is disabled (inline delivery mode).
 */
@Injectable()
export class OfflineConversionsSchedulerService {
  private readonly logger = new Logger(OfflineConversionsSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly offlineConversions: OfflineConversionsService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async sweepDueRetries() {
    const organizations = await this.prisma.organization.findMany({ select: { id: true } });
    let totalSwept = 0;
    for (const org of organizations) {
      try {
        const { swept } = await this.offlineConversions.sweepDueRetries(org.id);
        totalSwept += swept;
      } catch (error) {
        this.logger.error(
          `Offline conversion retry sweep failed org=${org.id}`,
          error instanceof Error ? error.message : error,
        );
      }
    }
    if (totalSwept > 0) {
      this.logger.log(`Offline conversion retry sweep re-queued ${totalSwept} item(s)`);
    }
  }
}
