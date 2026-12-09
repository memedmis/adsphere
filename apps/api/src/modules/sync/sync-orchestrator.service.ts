import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { NotificationType, WebhookEventType, IntegrationProvider } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { AlertsService } from '@/modules/alerts/alerts.service';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { WebhooksService } from '@/modules/webhooks/webhooks.service';
import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';
import { RealtimeGateway } from '@/infrastructure/realtime/realtime.gateway';
import { SyncProviderRegistry } from './providers/sync-provider.registry';
import { OrganizationSyncRegistry } from './providers/organization-sync.registry';
import { OrganizationSyncRunnerService } from './providers/organization-sync-runner.service';
import { SYNC_QUEUE, SYNC_JOB, SyncAccountJobData } from './sync.constants';

@Injectable()
export class SyncOrchestratorService {
  private readonly logger = new Logger(SyncOrchestratorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly syncProviderRegistry: SyncProviderRegistry,
    private readonly organizationSyncRegistry: OrganizationSyncRegistry,
    private readonly organizationSyncRunner: OrganizationSyncRunnerService,
    private readonly alertsService: AlertsService,
    private readonly notificationsService: NotificationsService,
    private readonly webhooksService: WebhooksService,
    private readonly cacheService: EnterpriseCacheService,
    private readonly realtimeGateway: RealtimeGateway,
    @Optional() @InjectQueue(SYNC_QUEUE) private readonly syncQueue: Queue | null,
  ) {}

  async syncAccount(connectedAccountId: string, userId?: string) {
    const account = await this.prisma.connectedAccount.findUnique({
      where: { id: connectedAccountId },
    });
    if (!account) {
      throw new Error(`Connected account not found: ${connectedAccountId}`);
    }

    const plugin = this.syncProviderRegistry.resolve(account);
    if (!plugin) {
      throw new Error(`Unsupported provider: ${account.provider}`);
    }

    if (!plugin.supports(account)) {
      return { skipped: true, reason: 'Account type not eligible for sync' };
    }

    const systemUserId = userId || 'system';
    let result: unknown;

    this.realtimeGateway.emitToOrganization(account.organizationId, 'sync:started', {
      connectedAccountId,
      provider: account.provider,
    });

    try {
      result = await plugin.sync({
        connectedAccountId,
        organizationId: account.organizationId,
        provider: account.provider,
        userId: systemUserId,
      });

      await this.cacheService.invalidateOrganization(account.organizationId);
      await this.alertsService.evaluateForAccount(account.organizationId, connectedAccountId);
      await this.notificationsService.create(account.organizationId, {
        type: NotificationType.SYNC_COMPLETED,
        title: 'Senkronizasyon tamamlandı',
        message: `${account.provider} hesabı başarıyla senkronize edildi.`,
      });
      await this.webhooksService.dispatch(account.organizationId, WebhookEventType.CAMPAIGN_SYNC, {
        connectedAccountId,
        provider: account.provider,
        result,
      });

      this.realtimeGateway.emitToOrganization(account.organizationId, 'sync:completed', {
        connectedAccountId,
        provider: account.provider,
        result,
      });

      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sync failed';
      await this.notificationsService.create(account.organizationId, {
        type: NotificationType.SYNC_FAILED,
        title: 'Senkronizasyon başarısız',
        message: `${account.provider}: ${message}`,
      });

      this.realtimeGateway.emitToOrganization(account.organizationId, 'sync:failed', {
        connectedAccountId,
        provider: account.provider,
        error: message,
      });

      throw error;
    }
  }

  async syncAllActiveAccounts() {
    const accounts = await this.prisma.connectedAccount.findMany({
      where: { status: 'ACTIVE' },
    });

    const jobs = accounts.filter((account) => this.syncProviderRegistry.supports(account));

    for (const account of jobs) {
      if (this.syncQueue) {
        await this.syncQueue.add(
          SYNC_JOB.ACCOUNT,
          {
            connectedAccountId: account.id,
            provider: account.provider,
          } satisfies SyncAccountJobData,
          {
            attempts: 3,
            backoff: { type: 'exponential', delay: 5000 },
            removeOnComplete: 100,
            removeOnFail: 50,
          },
        );
      } else {
        await this.syncAccount(account.id);
      }
    }

    this.logger.log(`Queued ${jobs.length} integration sync jobs`);
    this.realtimeGateway.emitGlobal('queue:update', { queued: jobs.length });
    return { queued: jobs.length };
  }

  async queueAccountSync(connectedAccountId: string, userId?: string) {
    const account = await this.prisma.connectedAccount.findUnique({
      where: { id: connectedAccountId },
    });
    if (!account) throw new Error('Account not found');

    if (this.syncQueue) {
      await this.syncQueue.add(
        SYNC_JOB.ACCOUNT,
        {
          connectedAccountId,
          provider: account.provider,
          triggeredBy: userId,
        } satisfies SyncAccountJobData,
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 5000 },
        },
      );

      this.realtimeGateway.emitToOrganization(account.organizationId, 'queue:update', {
        connectedAccountId,
        queued: true,
      });

      return { queued: true, connectedAccountId };
    }

    await this.syncAccount(connectedAccountId, userId);
    return { queued: false, connectedAccountId, synced: true };
  }

  async syncOrganization(
    organizationId: string,
    source: IntegrationProvider,
    userId = 'system',
  ) {
    const plugin = this.organizationSyncRegistry.resolve(source);
    if (!plugin) {
      throw new Error(`Unsupported organization sync source: ${source}`);
    }

    if (!(await plugin.isEnabled(organizationId))) {
      return { skipped: true, reason: `${source} not configured for organization` };
    }

    return this.organizationSyncRunner.run(organizationId, plugin, userId);
  }

  async syncAllOrganizationSources(organizationId: string, userId = 'system') {
    const results: Array<{ source: IntegrationProvider; result: unknown }> = [];

    for (const plugin of this.organizationSyncRegistry.list()) {
      if (!(await plugin.isEnabled(organizationId))) continue;
      const result = await this.syncOrganization(organizationId, plugin.source, userId);
      results.push({ source: plugin.source, result });
    }

    return { organizationId, results };
  }
}
