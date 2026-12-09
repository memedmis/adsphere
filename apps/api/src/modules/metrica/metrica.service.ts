import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationProvider, AuditAction } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ConnectedAccountRepository } from '@/modules/integrations/repositories/connected-account.repository';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { AuditLogRepository } from '@/modules/auth/repositories/audit-log.repository';
import { MetricaApiService } from './services/metrica-api.service';
import { SyncCheckpointRepository } from '@/modules/sync/repositories/sync-checkpoint.repository';

@Injectable()
export class MetricaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connectedAccountRepository: ConnectedAccountRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly metricaApiService: MetricaApiService,
    private readonly configService: ConfigService,
    private readonly syncCheckpointRepository: SyncCheckpointRepository,
  ) {}

  async getEnvSetup(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const oauthToken = this.configService.get<string>('YANDEX_METRICA_OAUTH_TOKEN');
    const counterId = this.configService.get<string>('YANDEX_METRICA_COUNTER_ID');
    const counterName =
      this.configService.get<string>('YANDEX_METRICA_COUNTER_NAME') || 'Yandex Metrica';
    const accounts = await this.connectedAccountRepository.findByOrganizationAndProvider(
      organizationId,
      IntegrationProvider.YANDEX_METRICA,
    );

    return {
      envConfigured: Boolean(oauthToken && counterId),
      envMissing: [
        !oauthToken ? 'YANDEX_METRICA_OAUTH_TOKEN' : null,
        !counterId ? 'YANDEX_METRICA_COUNTER_ID' : null,
      ].filter(Boolean) as string[],
      counterId: counterId || undefined,
      counterName,
      connected: accounts.length > 0,
      connectedAccounts: accounts.map(({ accessToken, refreshToken, ...rest }) => rest),
    };
  }

  async listCounters(organizationId: string, userId: string, oauthToken?: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const token = oauthToken || this.configService.get<string>('YANDEX_METRICA_OAUTH_TOKEN');
    if (!token) {
      throw new BadRequestException('YANDEX_METRICA_OAUTH_TOKEN .env dosyasında ayarlanmalı.');
    }
    return this.metricaApiService.listCounters(token);
  }

  async connectFromEnv(organizationId: string, userId: string) {
    const oauthToken = this.configService.get<string>('YANDEX_METRICA_OAUTH_TOKEN');
    const counterId = this.configService.get<string>('YANDEX_METRICA_COUNTER_ID');
    const counterName =
      this.configService.get<string>('YANDEX_METRICA_COUNTER_NAME') || 'Yandex Metrica';

    if (!oauthToken || !counterId) {
      throw new BadRequestException(
        'apps/api/.env dosyasında YANDEX_METRICA_OAUTH_TOKEN ve YANDEX_METRICA_COUNTER_ID ayarlanmalı.',
      );
    }

    return this.connectCounter(organizationId, counterId, oauthToken, counterName, userId);
  }

  async connectCounter(
    organizationId: string,
    counterId: string,
    oauthToken: string,
    counterName: string,
    userId: string,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const verified = await this.metricaApiService.verifyCounter(counterId, oauthToken);

    const account = await this.connectedAccountRepository.upsert({
      organizationId,
      provider: IntegrationProvider.YANDEX_METRICA,
      externalAccountId: counterId,
      accountName: counterName || verified.name,
      accessToken: oauthToken,
      metadata: {
        type: 'metrica_counter',
        counterId,
        counterName: counterName || verified.name,
        site: verified.site,
      },
    });

    await this.auditLogRepository.create({
      userId: userId === 'system' ? undefined : userId,
      organizationId,
      action: AuditAction.METRICA_CONNECT,
      resource: 'metrica',
      resourceId: account.id,
    });

    const { accessToken, refreshToken, ...safe } = account;

    try {
      await this.syncAccount(account.id, userId);
      return { ...safe, synced: true };
    } catch (error) {
      return {
        ...safe,
        synced: false,
        syncWarning: this.extractErrorMessage(error),
      };
    }
  }

  async syncAccount(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Connected account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    const metadata = account.metadata as { counterId?: string } | null;
    const counterId = metadata?.counterId || account.externalAccountId!;
    const tokens = this.connectedAccountRepository.getDecryptedTokens(account);
    const startedAt = new Date();
    const syncLog = await this.prisma.syncLog.create({
      data: {
        connectedAccountId,
        organizationId: account.organizationId,
        provider: account.provider,
        status: 'running',
        startedAt,
      },
    });

    try {
      const checkpoint = await this.syncCheckpointRepository.get(
        account.organizationId,
        IntegrationProvider.YANDEX_METRICA,
        connectedAccountId,
      );
      const dateFrom = checkpoint?.cursor
        ? this.overlapDate(checkpoint.cursor)
        : undefined;

      const metrics = await this.metricaApiService.fetchDailyMetrics(
        counterId,
        tokens.accessToken,
        dateFrom ? { dateFrom } : { days: 30 },
      );

      for (const metric of metrics) {
        await this.prisma.metricaDailyMetric.upsert({
          where: {
            connectedAccountId_date: { connectedAccountId, date: metric.date },
          },
          create: { connectedAccountId, ...metric },
          update: { ...metric, syncedAt: new Date() },
        });
      }

      const latestDate = metrics.reduce<string | null>((latest, row) => {
        if (!latest || row.date > latest) return row.date;
        return latest;
      }, checkpoint?.cursor ?? null);

      if (latestDate) {
        await this.syncCheckpointRepository.upsert(
          account.organizationId,
          IntegrationProvider.YANDEX_METRICA,
          connectedAccountId,
          latestDate,
          { incremental: Boolean(checkpoint?.cursor), rows: metrics.length },
        );
      }

      await this.connectedAccountRepository.updateSyncStatus(connectedAccountId);
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: 'completed',
          recordsProcessed: metrics.length,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
        },
      });

      return { metrics: metrics.length };
    } catch (error) {
      const message = this.extractErrorMessage(error);
      await this.connectedAccountRepository.updateSyncStatus(connectedAccountId, message);
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: 'error',
          errorMessage: message,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
        },
      });
      throw error;
    }
  }

  async getMetrics(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    return this.prisma.metricaDailyMetric.findMany({
      where: { connectedAccountId },
      orderBy: { date: 'asc' },
    });
  }

  private overlapDate(cursor: string): string {
    const date = new Date(`${cursor}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
  }

  private extractErrorMessage(error: unknown): string {
    if (error instanceof BadRequestException) {
      const response = error.getResponse();
      if (typeof response === 'string') return response;
      if (typeof response === 'object' && response && 'message' in response) {
        const message = (response as { message?: string | string[] }).message;
        if (Array.isArray(message)) return message.join(', ');
        if (typeof message === 'string') return message;
      }
    }
    return error instanceof Error ? error.message : 'Metrica sync failed';
  }
}
