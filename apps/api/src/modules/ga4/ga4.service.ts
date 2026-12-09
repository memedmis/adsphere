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
import { Ga4ApiService } from './services/ga4-api.service';
import { throwGoogleApiBadRequest } from '@/infrastructure/google/google-api-error.util';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';

@Injectable()
export class Ga4Service {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connectedAccountRepository: ConnectedAccountRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly ga4ApiService: Ga4ApiService,
    private readonly demoData: DemoDataService,
  ) {}

  async listProperties(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const oauth = await this.connectedAccountRepository.findGoogleOAuthCredentials(organizationId);
    if (!oauth) throw new BadRequestException('Connect Google OAuth first');

    const tokens = this.connectedAccountRepository.getDecryptedTokens(oauth);
    if (!tokens.refreshToken) {
      throw new BadRequestException(
        'Google refresh token eksik. Entegrasyonlar sayfasından "Yeniden Bağla" ile Google hesabını tekrar bağlayın.',
      );
    }

    try {
      return await this.ga4ApiService.listProperties(oauth);
    } catch (error) {
      throwGoogleApiBadRequest(error, 'GA4 mülkleri alınamadı');
    }
  }

  async connectProperty(
    organizationId: string,
    propertyId: string,
    displayName: string,
    userId: string,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const oauth = await this.connectedAccountRepository.findGoogleOAuthCredentials(organizationId);
    if (!oauth) throw new BadRequestException('Connect Google OAuth first');

    const tokens = this.connectedAccountRepository.getDecryptedTokens(oauth);
    const account = await this.connectedAccountRepository.upsert({
      organizationId,
      provider: IntegrationProvider.GA4,
      externalAccountId: propertyId,
      accountName: displayName,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      metadata: { type: 'ga4_property', propertyId, displayName },
    });

    await this.auditLogRepository.create({
      userId: userId === 'system' ? undefined : userId,
      organizationId,
      action: AuditAction.GA4_CONNECT,
      resource: 'ga4',
      resourceId: account.id,
    });

    await this.syncAccount(account.id, userId);
    const { accessToken, refreshToken, ...safe } = account;
    return safe;
  }

  async syncAccount(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Connected account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    const metadata = account.metadata as { propertyId?: string } | null;
    const propertyId = metadata?.propertyId || account.externalAccountId!;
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
      const dailyMetrics = await this.ga4ApiService.fetchDailyMetrics(account, propertyId);
      for (const metric of dailyMetrics) {
        await this.prisma.ga4DailyMetric.upsert({
          where: {
            connectedAccountId_date: { connectedAccountId, date: metric.date },
          },
          create: { connectedAccountId, propertyId, ...metric },
          update: { ...metric, propertyId, syncedAt: new Date() },
        });
      }

      const sources = await this.ga4ApiService.fetchTrafficSources(account, propertyId);
      for (const source of sources) {
        await this.prisma.ga4TrafficSource.upsert({
          where: {
            connectedAccountId_date_source_medium: {
              connectedAccountId,
              date: source.date,
              source: source.source,
              medium: source.medium,
            },
          },
          create: { connectedAccountId, ...source },
          update: source,
        });
      }

      const landingPages = await this.ga4ApiService.fetchLandingPages(account, propertyId);
      const pageEvents = await this.ga4ApiService.fetchLandingPageEvents(account, propertyId);
      for (const page of landingPages) {
        const events = pageEvents.get(page.pagePath);
        await this.prisma.ga4LandingPageMetric.upsert({
          where: {
            connectedAccountId_date_pagePath_country_campaign_device: {
              connectedAccountId,
              date: page.date,
              pagePath: page.pagePath,
              country: page.country,
              campaign: page.campaign,
              device: page.device,
            },
          },
          create: {
            connectedAccountId,
            ...page,
            ctaClicks: events?.ctaClicks || 0,
            whatsappClicks: events?.whatsappClicks || 0,
            formSubmits: events?.formSubmits || 0,
            phoneClicks: events?.phoneClicks || 0,
          },
          update: {
            ...page,
            ctaClicks: events?.ctaClicks || 0,
            whatsappClicks: events?.whatsappClicks || 0,
            formSubmits: events?.formSubmits || 0,
            phoneClicks: events?.phoneClicks || 0,
            syncedAt: new Date(),
          },
        });
      }

      const utmMetrics = await this.ga4ApiService.fetchUtmMetrics(account, propertyId);
      for (const utm of utmMetrics) {
        await this.prisma.ga4UtmMetric.upsert({
          where: {
            connectedAccountId_date_utmSource_utmMedium_utmCampaign_utmContent_utmTerm_gclid: {
              connectedAccountId,
              date: utm.date,
              utmSource: utm.utmSource,
              utmMedium: utm.utmMedium,
              utmCampaign: utm.utmCampaign,
              utmContent: utm.utmContent,
              utmTerm: utm.utmTerm,
              gclid: utm.gclid,
            },
          },
          create: { connectedAccountId, ...utm },
          update: { ...utm, syncedAt: new Date() },
        });
      }

      const ga4DeviceMetrics = await this.ga4ApiService.fetchDeviceMetrics(account, propertyId);
      for (const deviceMetric of ga4DeviceMetrics) {
        const deviceKey = deviceMetric.device.toUpperCase();
        const existing = await this.prisma.googleAdsDeviceMetric.findFirst({
          where: { connectedAccountId, date: deviceMetric.date, device: deviceKey },
        });
        if (existing) {
          await this.prisma.googleAdsDeviceMetric.update({
            where: { id: existing.id },
            data: {
              sessions: existing.sessions + deviceMetric.sessions,
              bounceRate: deviceMetric.bounceRate,
            },
          });
        } else {
          await this.prisma.googleAdsDeviceMetric.create({
            data: {
              connectedAccountId,
              date: deviceMetric.date,
              device: deviceKey,
              spend: 0,
              ctr: 0,
              cpa: 0,
              conversions: 0,
              sessions: deviceMetric.sessions,
              bounceRate: deviceMetric.bounceRate,
            },
          });
        }
      }

      await this.connectedAccountRepository.updateSyncStatus(connectedAccountId);
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: 'completed',
          recordsProcessed:
            dailyMetrics.length +
            sources.length +
            landingPages.length +
            utmMetrics.length +
            ga4DeviceMetrics.length,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
        },
      });

      return {
        dailyMetrics: dailyMetrics.length,
        trafficSources: sources.length,
        landingPages: landingPages.length,
        utmMetrics: utmMetrics.length,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'GA4 sync failed';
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
    if (this.demoData.isEnabled()) {
      void userId;
      return this.demoData.getGa4Metrics();
    }
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    const metrics = await this.prisma.ga4DailyMetric.findMany({
      where: { connectedAccountId },
      orderBy: { date: 'asc' },
    });

    const totals = metrics.reduce(
      (acc, row) => ({
        users: acc.users + row.users,
        sessions: acc.sessions + row.sessions,
        pageViews: acc.pageViews + row.pageViews,
        conversions: acc.conversions + row.conversions,
      }),
      { users: 0, sessions: 0, pageViews: 0, conversions: 0 },
    );

    return { metrics, totals };
  }

  async getTrafficSources(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    return this.prisma.ga4TrafficSource.findMany({
      where: { connectedAccountId },
      orderBy: { sessions: 'desc' },
      take: 50,
    });
  }
}
