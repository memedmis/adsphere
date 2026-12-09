import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationProvider } from '@prisma/client';
import Redis from 'ioredis';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

type HealthStatus = 'green' | 'yellow' | 'red';

@Injectable()
export class HealthScoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly configService: ConfigService,
  ) {}

  private statusFromAccount(
    account: { status: string; lastSyncAt: Date | null; lastSyncError: string | null; tokenExpiresAt: Date | null },
  ): HealthStatus {
    if (account.status === 'ERROR' || account.status === 'REVOKED') return 'red';
    if (account.lastSyncError) return 'yellow';
    if (account.tokenExpiresAt && account.tokenExpiresAt < new Date()) return 'yellow';
    if (!account.lastSyncAt) return 'yellow';
    const hoursSinceSync = (Date.now() - account.lastSyncAt.getTime()) / 3600000;
    if (hoursSinceSync > 48) return 'yellow';
    return 'green';
  }

  async getHealthScore(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const accounts = await this.prisma.connectedAccount.findMany({
      where: { organizationId },
    });

    const byProvider = (provider: IntegrationProvider) => {
      const acc = accounts.find((a) => a.provider === provider);
      if (!acc) return { status: 'red' as HealthStatus, message: 'Bağlı değil' };
      return {
        status: this.statusFromAccount(acc),
        message: acc.lastSyncError || (acc.lastSyncAt ? 'Senkronize' : 'Henüz sync yok'),
        lastSyncAt: acc.lastSyncAt,
      };
    };

    const redisHealth = await (async () => {
      try {
        const redis = new Redis({
          host: this.configService.get('REDIS_HOST') || 'localhost',
          port: parseInt(this.configService.get('REDIS_PORT') || '6379', 10),
          connectTimeout: 2000,
          maxRetriesPerRequest: 1,
        });
        await redis.ping();
        redis.disconnect();
        return { status: 'green' as HealthStatus, message: 'Redis aktif' };
      } catch {
        return { status: 'yellow' as HealthStatus, message: 'Redis erişilemiyor — queue devre dışı' };
      }
    })();

    const recentSyncErrors = await this.prisma.syncLog.count({
      where: { status: 'error', startedAt: { gte: new Date(Date.now() - 86400000) } },
    });

    const checks = {
      googleAds: byProvider(IntegrationProvider.GOOGLE_ADS),
      meta: byProvider(IntegrationProvider.META_ADS),
      ga4: byProvider(IntegrationProvider.GA4),
      searchConsole: byProvider(IntegrationProvider.SEARCH_CONSOLE),
      clarity: byProvider(IntegrationProvider.CLARITY),
      token: {
        status: (accounts.some((a) => a.tokenExpiresAt && a.tokenExpiresAt < new Date())
          ? 'yellow'
          : 'green') as HealthStatus,
        message: 'Token durumu',
      },
      cron: {
        status: (recentSyncErrors > 0 ? 'yellow' : 'green') as HealthStatus,
        message: recentSyncErrors > 0 ? `${recentSyncErrors} sync hatası (24s)` : 'Cron stabil',
      },
      queue: { status: redisHealth.status, message: redisHealth.message },
      api: { status: 'green' as HealthStatus, message: 'API çalışıyor' },
    };

    const values = Object.values(checks).map((c) => c.status);
    const score = Math.round(
      (values.filter((v) => v === 'green').length / values.length) * 100,
    );

    return { score, checks };
  }
}
