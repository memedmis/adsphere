import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { IntegrationProvider, AuditAction } from '@prisma/client';
import { ConnectedAccountRepository } from '@/modules/integrations/repositories/connected-account.repository';
import { GoogleAdsCampaignRepository } from './repositories/google-ads-campaign.repository';
import { GoogleAdsApiService } from './services/google-ads-api.service';
import { OrganizationRepository } from '@/modules/organizations/repositories/organization.repository';
import { AuditLogRepository } from '@/modules/auth/repositories/audit-log.repository';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ConfigService } from '@nestjs/config';
import { throwGoogleApiBadRequest } from '@/infrastructure/google/google-api-error.util';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';

@Injectable()
export class GoogleAdsService {
  constructor(
    private readonly connectedAccountRepository: ConnectedAccountRepository,
    private readonly campaignRepository: GoogleAdsCampaignRepository,
    private readonly googleAdsApiService: GoogleAdsApiService,
    private readonly organizationRepository: OrganizationRepository,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly demoData: DemoDataService,
  ) {}

  private async verifyOrgAccess(organizationId: string, userId: string) {
    if (userId === 'system') return;
    const orgs = await this.organizationRepository.findByUserId(userId);
    if (!orgs.some((o) => o.id === organizationId)) {
      throw new ForbiddenException('Access denied to this organization');
    }
  }

  private async verifyDemoAccess(userId: string) {
    const orgs = await this.organizationRepository.findByUserId(userId);
    if (!orgs.length) throw new ForbiddenException('Access denied');
  }

  async getConnectedAccounts(organizationId: string, userId: string) {
    await this.verifyOrgAccess(organizationId, userId);
    const accounts = await this.connectedAccountRepository.findByOrganizationAndProvider(
      organizationId,
      IntegrationProvider.GOOGLE_ADS,
    );
    return accounts
      .filter((account) => {
        const metadata = account.metadata as { type?: string } | null;
        return metadata?.type === 'ads_account';
      })
      .map(({ accessToken, refreshToken, ...rest }) => rest);
  }

  async listAccessibleCustomers(organizationId: string, userId: string) {
    await this.verifyOrgAccess(organizationId, userId);

    const devToken = this.configService.get<string>('GOOGLE_ADS_DEVELOPER_TOKEN');
    if (!devToken || devToken.startsWith('YOUR_')) {
      throw new BadRequestException(
        'GOOGLE_ADS_DEVELOPER_TOKEN .env dosyasında ayarlanmamış. Google Ads API Center tokenını ekleyin.',
      );
    }

    const googleAccount = await this.connectedAccountRepository.findGoogleOAuthCredentials(organizationId);

    if (!googleAccount) {
      throw new BadRequestException(
        'No Google account connected. Please connect via Google OAuth first.',
      );
    }

    const tokens = this.connectedAccountRepository.getDecryptedTokens(googleAccount);
    if (!tokens.refreshToken) {
      throw new BadRequestException(
        'Google refresh token eksik. Entegrasyonlar sayfasından "Yeniden Bağla" ile Google hesabını tekrar bağlayın.',
      );
    }

    try {
      const customers = await this.googleAdsApiService.listAccessibleCustomers(googleAccount);
      const details = await Promise.all(
        customers.map(async (c: { customerId: string; resourceName: string }) => {
          try {
            return await this.googleAdsApiService.getCustomerDetails(googleAccount, c.customerId);
          } catch {
            return { customerId: c.customerId, descriptiveName: c.customerId, error: true };
          }
        }),
      );
      return details;
    } catch (error) {
      throwGoogleApiBadRequest(error, 'Google Ads hesapları alınamadı');
    }
  }

  async connectAccount(
    organizationId: string,
    customerId: string,
    userId: string,
    ipAddress?: string,
  ) {
    await this.verifyOrgAccess(organizationId, userId);

    const googleAccount = await this.connectedAccountRepository.findGoogleOAuthCredentials(organizationId);

    if (!googleAccount) {
      throw new BadRequestException('Connect Google OAuth before linking Google Ads account');
    }

    const normalizedCustomerId = customerId.replace(/-/g, '');
    const loginCustomerId = await this.googleAdsApiService.resolveLoginCustomerId(
      googleAccount,
      normalizedCustomerId,
    );

    let details;
    try {
      details = await this.googleAdsApiService.getCustomerDetails(
        googleAccount,
        normalizedCustomerId,
        loginCustomerId,
      );
    } catch (error) {
      throwGoogleApiBadRequest(error, 'Google Ads hesabı bağlanamadı');
    }

    const tokens = this.connectedAccountRepository.getDecryptedTokens(googleAccount);

    const account = await this.connectedAccountRepository.upsert({
      organizationId,
      provider: IntegrationProvider.GOOGLE_ADS,
      externalAccountId: normalizedCustomerId,
      accountName: details.descriptiveName || normalizedCustomerId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      metadata: { type: 'ads_account', loginCustomerId, ...details },
    });

    await this.auditLogRepository.create({
      userId,
      organizationId,
      action: AuditAction.GOOGLE_CONNECT,
      resource: 'google_ads',
      resourceId: account.id,
      ipAddress,
    });

    const { accessToken, refreshToken, ...safe } = account;

    try {
      await this.syncAccount(account.id, userId);
      return { ...safe, synced: true };
    } catch (error) {
      return {
        ...safe,
        synced: false,
        syncWarning: this.extractSyncErrorMessage(error),
      };
    }
  }

  private extractSyncErrorMessage(error: unknown): string {
    if (error instanceof BadRequestException) {
      const response = error.getResponse();
      if (typeof response === 'string') return response;
      if (typeof response === 'object' && response && 'message' in response) {
        const message = (response as { message?: string | string[] }).message;
        if (Array.isArray(message)) return message.join(', ');
        if (typeof message === 'string') return message;
      }
    }
    if (error instanceof Error) return error.message;
    try {
      return JSON.stringify(error);
    } catch {
      return 'Google Ads senkronizasyonu başarısız';
    }
  }

  async syncAccount(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Connected account not found');

    await this.verifyOrgAccess(account.organizationId, userId);

    const customerId = account.externalAccountId!;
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
      const campaigns = await this.googleAdsApiService.syncCampaigns(account, customerId);
      for (const campaign of campaigns) {
        await this.campaignRepository.upsertCampaign({
          connectedAccountId,
          ...campaign,
          startDate: campaign.startDate ?? undefined,
          endDate: campaign.endDate ?? undefined,
        });
      }

      const keywords = await this.googleAdsApiService.syncKeywords(account, customerId);
      for (const keyword of keywords) {
        await this.prisma.googleAdsKeyword.upsert({
          where: {
            connectedAccountId_keywordId: {
              connectedAccountId,
              keywordId: keyword.keywordId,
            },
          },
          create: { connectedAccountId, ...keyword },
          update: { ...keyword, syncedAt: new Date() },
        });
      }

      const deviceMetrics = await this.googleAdsApiService.syncDeviceMetrics(account, customerId);
      for (const metric of deviceMetrics) {
        await this.prisma.googleAdsDeviceMetric.upsert({
          where: {
            connectedAccountId_date_device: {
              connectedAccountId,
              date: metric.date,
              device: metric.device,
            },
          },
          create: { connectedAccountId, ...metric, sessions: 0, bounceRate: 0 },
          update: { ...metric, syncedAt: new Date() },
        });
      }

      const countryMetrics = await this.googleAdsApiService.syncCountryMetrics(account, customerId);
      for (const metric of countryMetrics) {
        await this.prisma.googleAdsCountryMetric.upsert({
          where: {
            connectedAccountId_date_countryCode: {
              connectedAccountId,
              date: metric.date,
              countryCode: metric.countryCode,
            },
          },
          create: { connectedAccountId, ...metric },
          update: { ...metric, syncedAt: new Date() },
        });
      }

      const hourlyMetrics = await this.googleAdsApiService.syncHourlyMetrics(account, customerId);
      for (const metric of hourlyMetrics) {
        await this.prisma.googleAdsHourlyMetric.upsert({
          where: {
            connectedAccountId_date_hour: {
              connectedAccountId,
              date: metric.date,
              hour: metric.hour,
            },
          },
          create: { connectedAccountId, ...metric },
          update: { ...metric, syncedAt: new Date() },
        });
      }

      await this.connectedAccountRepository.updateSyncStatus(connectedAccountId);
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: 'completed',
          recordsProcessed:
            campaigns.length +
            keywords.length +
            deviceMetrics.length +
            countryMetrics.length +
            hourlyMetrics.length,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
        },
      });

      return {
        campaigns: campaigns.length,
        keywords: keywords.length,
        deviceMetrics: deviceMetrics.length,
        countryMetrics: countryMetrics.length,
        hourlyMetrics: hourlyMetrics.length,
      };
    } catch (error) {
      const message = this.extractSyncErrorMessage(error);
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
      if (!(error instanceof BadRequestException)) {
        throwGoogleApiBadRequest(error, 'Google Ads senkronizasyonu başarısız');
      }
      throw error;
    }
  }

  async getCampaigns(
    connectedAccountId: string,
    userId: string,
    page = 1,
    pageSize = 25,
    status?: string,
    search?: string,
  ) {
    if (this.demoData.isEnabled()) {
      await this.verifyDemoAccess(userId);
      return this.demoData.getCampaigns(page, pageSize, status, search);
    }
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Connected account not found');
    await this.verifyOrgAccess(account.organizationId, userId);
    return this.campaignRepository.findByAccount(connectedAccountId, page, pageSize, status, search);
  }

  async getDashboard(connectedAccountId: string, userId: string) {
    if (this.demoData.isEnabled()) {
      await this.verifyDemoAccess(userId);
      return this.demoData.getDashboardMetrics();
    }
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Connected account not found');
    await this.verifyOrgAccess(account.organizationId, userId);
    return this.campaignRepository.getDashboardMetrics(connectedAccountId);
  }
}
