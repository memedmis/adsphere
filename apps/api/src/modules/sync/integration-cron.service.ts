import { Injectable, Logger, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { IntegrationProvider, OrganizationType } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';
import { QuoteApiService } from '@/modules/quotes/services/quote-api.service';
import { SyncOrchestratorService } from './sync-orchestrator.service';

@Injectable()
export class IntegrationCronService {
  private readonly logger = new Logger(IntegrationCronService.name);
  private quoteSyncRunning = false;
  private integrationSyncRunning = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly syncOrchestrator: SyncOrchestratorService,
    private readonly quoteApiService: QuoteApiService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async runHourlyIntegrationSync() {
    if (isRedisEnabled()) return;

    if (this.integrationSyncRunning) {
      this.logger.warn('Hourly integration sync skipped — previous run still active');
      return;
    }

    this.integrationSyncRunning = true;
    try {
      const result = await this.syncOrchestrator.syncAllActiveAccounts();
      this.logger.log(`Hourly integration sync completed (${result.queued} accounts)`);
    } catch (error) {
      this.logger.error(
        'Hourly integration sync failed',
        error instanceof Error ? error.message : error,
      );
    } finally {
      this.integrationSyncRunning = false;
    }
  }

  @Cron(CronExpression.EVERY_2_HOURS)
  async runScheduledQuoteSync() {
    if (!this.isQuoteSyncEnabled()) return;
    if (this.quoteSyncRunning) {
      this.logger.warn('Quote sync skipped — previous run still active');
      return;
    }

    const organizationIds = await this.resolveQuoteSyncOrganizationIds();
    if (!organizationIds.length) {
      this.logger.warn('Quote sync skipped — no target organization configured');
      return;
    }

    this.quoteSyncRunning = true;
    try {
      for (const organizationId of organizationIds) {
        const result = await this.syncOrchestrator.syncOrganization(
          organizationId,
          IntegrationProvider.QUOTE_SYSTEM,
          'system',
        );
        this.logger.log(
          `Quote sync org=${organizationId} result=${JSON.stringify(result)}`,
        );
      }
    } catch (error) {
      this.logger.error('Scheduled quote sync failed', error instanceof Error ? error.message : error);
    } finally {
      this.quoteSyncRunning = false;
    }
  }

  private isQuoteSyncEnabled(): boolean {
    const flag = this.configService.get<string>('QUOTE_SYNC_ENABLED');
    if (flag === 'false') return false;
    return this.quoteApiService.isConfigured();
  }

  private async resolveQuoteSyncOrganizationIds(): Promise<string[]> {
    const explicitId = this.configService.get<string>('QUOTE_SYNC_ORGANIZATION_ID')?.trim();
    if (explicitId) return [explicitId];

    const orgs = await this.prisma.organization.findMany({
      where: { type: OrganizationType.CLIENT },
      select: { id: true },
    });

    if (orgs.length === 1) return [orgs[0].id];

    if (orgs.length > 1) {
      this.logger.warn(
        'Multiple CLIENT organizations found — set QUOTE_SYNC_ORGANIZATION_ID to enable scheduled quote sync',
      );
    }

    return [];
  }
}
