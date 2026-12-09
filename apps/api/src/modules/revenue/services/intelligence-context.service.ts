import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { DataQualityService } from '@/modules/data-quality/data-quality.service';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';
import { RevenueService } from '../revenue.service';
import { AttributionService } from './attribution.service';

@Injectable()
export class IntelligenceContextService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revenueService: RevenueService,
    private readonly attributionService: AttributionService,
    private readonly dataQualityService: DataQualityService,
    private readonly demoData: DemoDataService,
  ) {}

  async buildFullContext(organizationId: string, userId: string, days = 30) {
    const accounts = await this.prisma.connectedAccount.findMany({
      where: { organizationId, status: 'ACTIVE' },
    });
    const accountIds = accounts.map((a) => a.id);

    const [revenue, journeySamples, channelBreakdown, advertising, metrica, dataQuality, attributionCoverage] =
      await Promise.all([
      this.revenueService.getExecutiveSummary(organizationId, userId, days),
      this.attributionService.getAttributionSamples(organizationId, userId, 8),
      this.attributionService.getChannelBreakdown(organizationId, userId, days),
      this.buildAdvertisingContext(accountIds),
      this.buildMetricaSummary(organizationId, days),
      this.dataQualityService.buildSummary(organizationId),
      this.buildAttributionCoverage(organizationId),
    ]);

    return {
      periodDays: days,
      connectedIntegrations: accounts.map((a) => ({
        provider: a.provider,
        name: a.accountName,
        lastSyncAt: a.lastSyncAt,
      })),
      revenue,
      attribution: {
        channels: channelBreakdown.channels.slice(0, 8),
        eventCounts: channelBreakdown.eventCounts,
      },
      journeySamples,
      advertising,
      metrica,
      dataQuality,
      attributionCoverage,
    };
  }

  hasAnyData(context: Awaited<ReturnType<typeof this.buildFullContext>>): boolean {
    return (
      context.advertising.campaigns.length > 0 ||
      context.revenue.totals.quotes > 0 ||
      context.revenue.totals.payments > 0 ||
      context.revenue.totals.totalCalls > 0 ||
      context.journeySamples.length > 0 ||
      Boolean(context.metrica?.hasData)
    );
  }

  private async buildAdvertisingContext(accountIds: string[]) {
    if (this.demoData.isEnabled()) {
      return this.demoData.getAdvertisingContext();
    }

    if (!accountIds.length) {
      return { campaigns: [], topKeywords: [], ga4Daily: [], topCountries: [] };
    }

    const [campaigns, keywords, ga4, countries] = await Promise.all([
      this.prisma.googleAdsCampaign.findMany({
        where: { connectedAccountId: { in: accountIds } },
        take: 50,
      }),
      this.prisma.googleAdsKeyword.findMany({
        where: { connectedAccountId: { in: accountIds } },
        orderBy: { costMicros: 'desc' },
        take: 30,
      }),
      this.prisma.ga4DailyMetric.findMany({
        where: { connectedAccountId: { in: accountIds } },
        orderBy: { date: 'desc' },
        take: 30,
      }),
      this.prisma.googleAdsCountryMetric.findMany({
        where: { connectedAccountId: { in: accountIds } },
        take: 20,
      }),
    ]);

    return {
      campaigns: campaigns.map((c) => ({
        name: c.name,
        status: c.status,
        spend: Number(c.costMicros) / 1_000_000,
        clicks: Number(c.clicks),
        conversions: c.conversions,
        ctr: c.ctr,
      })),
      topKeywords: keywords.map((k) => ({
        text: k.text,
        spend: Number(k.costMicros) / 1_000_000,
        clicks: Number(k.clicks),
        conversions: k.conversions,
      })),
      ga4Daily: ga4.map((m) => ({
        date: m.date,
        users: m.users,
        sessions: m.sessions,
        conversions: m.conversions,
      })),
      topCountries: countries.map((c) => ({
        country: c.countryName,
        spend: c.spend,
        conversions: c.conversions,
      })),
    };
  }

  private async buildMetricaSummary(organizationId: string, days: number) {
    const metricaAccount = await this.prisma.connectedAccount.findFirst({
      where: {
        organizationId,
        provider: IntegrationProvider.YANDEX_METRICA,
        status: 'ACTIVE',
      },
    });
    if (!metricaAccount) return null;

    const sinceDate = this.formatDate(this.daysAgo(days));
    const metrics = await this.prisma.metricaDailyMetric.findMany({
      where: {
        connectedAccountId: metricaAccount.id,
        date: { gte: sinceDate },
      },
      orderBy: { date: 'desc' },
      take: days,
    });

    if (!metrics.length) {
      return { connected: true, hasData: false, counterName: metricaAccount.accountName };
    }

    const totals = metrics.reduce(
      (acc, m) => ({
        visits: acc.visits + m.visits,
        users: acc.users + m.users,
        pageviews: acc.pageviews + m.pageviews,
        goalReaches: acc.goalReaches + m.goalReaches,
      }),
      { visits: 0, users: 0, pageviews: 0, goalReaches: 0 },
    );

    return {
      connected: true,
      hasData: true,
      counterName: metricaAccount.accountName,
      periodDays: days,
      totals,
      recentDays: metrics.slice(0, 7).map((m) => ({
        date: m.date,
        visits: m.visits,
        users: m.users,
        bounceRate: m.bounceRate,
      })),
    };
  }

  private async buildAttributionCoverage(organizationId: string) {
    const [visitors, sessions, snapshots, offlineConversions] = await Promise.all([
      this.prisma.visitor.count({ where: { organizationId } }),
      this.prisma.session.count({ where: { organizationId } }),
      this.prisma.attributionSnapshot.aggregate({
        where: { organizationId },
        _avg: { confidence: true },
        _count: { _all: true },
      }),
      this.prisma.offlineConversion.groupBy({
        by: ['status'],
        where: { organizationId },
        _count: { _all: true },
      }),
    ]);
    return {
      source: 'person_timeline_projection',
      visitors,
      sessions,
      snapshots: snapshots._count._all,
      averageConfidence: snapshots._avg.confidence ?? 0,
      offlineConversions: offlineConversions.map((row) => ({ status: row.status, count: row._count._all })),
    };
  }

  private daysAgo(days: number) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date;
  }

  private formatDate(date: Date) {
    return date.toISOString().slice(0, 10);
  }
}
