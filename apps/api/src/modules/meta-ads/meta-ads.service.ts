import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { IntegrationProvider, AuditAction } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ConnectedAccountRepository } from '@/modules/integrations/repositories/connected-account.repository';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { AuditLogRepository } from '@/modules/auth/repositories/audit-log.repository';
import { MetaAdsApiService } from './services/meta-ads-api.service';

@Injectable()
export class MetaAdsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connectedAccountRepository: ConnectedAccountRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly metaAdsApiService: MetaAdsApiService,
  ) {}

  async connectAccount(
    organizationId: string,
    adAccountId: string,
    accessToken: string,
    userId: string,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const accountInfo = await this.metaAdsApiService.validateAdAccount(adAccountId, accessToken);

    const account = await this.connectedAccountRepository.upsert({
      organizationId,
      provider: IntegrationProvider.META_ADS,
      externalAccountId: adAccountId.replace('act_', ''),
      accountName: accountInfo.name || adAccountId,
      accessToken,
      metadata: {
        type: 'meta_ad_account',
        adAccountId: adAccountId.replace('act_', ''),
        currency: accountInfo.currency,
      },
    });

    await this.auditLogRepository.create({
      userId: userId === 'system' ? undefined : userId,
      organizationId,
      action: AuditAction.META_CONNECT,
      resource: 'meta_ads',
      resourceId: account.id,
    });

    await this.syncAccount(account.id, userId);
    const { accessToken: _a, refreshToken, ...safe } = account;
    return safe;
  }

  async syncAccount(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Connected account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    const metadata = account.metadata as { adAccountId?: string; accessToken?: string } | null;
    const adAccountId = metadata?.adAccountId || account.externalAccountId!;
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
      const tokens = this.connectedAccountRepository.getDecryptedTokens(account);
      const insights = await this.metaAdsApiService.fetchCampaignInsights(
        account,
        adAccountId,
        tokens.accessToken,
      );
      for (const insight of insights) {
        await this.prisma.metaCampaignInsight.upsert({
          where: {
            connectedAccountId_campaignId_date: {
              connectedAccountId,
              campaignId: insight.campaignId,
              date: insight.date,
            },
          },
          create: { connectedAccountId, ...insight },
          update: { ...insight, syncedAt: new Date() },
        });
      }

      await this.connectedAccountRepository.updateSyncStatus(connectedAccountId);
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: 'completed',
          recordsProcessed: insights.length,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
        },
      });

      return { campaigns: insights.length };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Meta sync failed';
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

  async getCampaigns(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    return this.prisma.metaCampaignInsight.findMany({
      where: { connectedAccountId },
      orderBy: { spend: 'desc' },
    });
  }

  async getSummary(connectedAccountId: string, userId: string) {
    const campaigns = await this.getCampaigns(connectedAccountId, userId);
    return campaigns.reduce(
      (acc, row) => ({
        spend: acc.spend + row.spend,
        reach: acc.reach + row.reach,
        impressions: acc.impressions + row.impressions,
        clicks: acc.clicks + row.clicks,
        leads: acc.leads + row.leads,
        conversions: acc.conversions + row.conversions,
      }),
      { spend: 0, reach: 0, impressions: 0, clicks: 0, leads: 0, conversions: 0 },
    );
  }
}
