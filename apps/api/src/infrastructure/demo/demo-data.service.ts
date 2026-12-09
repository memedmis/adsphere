import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConnectionStatus, IntegrationProvider } from '@prisma/client';
import {
  DEMO_CLARITY_ACCOUNT_ID,
  DEMO_GA4_ACCOUNT_ID,
  DEMO_GOOGLE_ADS_ACCOUNT_ID,
  DEMO_GSC_ACCOUNT_ID,
  DEMO_META_ACCOUNT_ID,
  isDemoAccountId,
} from './demo-data.constants';
import {
  enrichPersonJourney,
  buildDemoPersonJourney,
  getDemoAttributionSamples,
  getDemoChannelBreakdown,
  getDemoMatchingCenterOverview,
  getDemoPersonAttribution,
  getDemoPersonMatchDetail,
  getDemoPersonsList,
  getDemoRevenueSummary,
} from './demo-crm.data';
import {
  getDemoCountryMetrics,
  getDemoDeviceMetrics,
  getDemoFunnel,
  getDemoHourlyMetrics,
  getDemoKeywords,
  getDemoLandingPages,
  getDemoUtm,
} from './demo-analytics.data';

@Injectable()
export class DemoDataService {
  constructor(private readonly configService: ConfigService) {}

  isEnabled(): boolean {
    return this.configService.get<string>('DEMO_DATA_ENABLED', 'false') === 'true';
  }

  isDemoAccountId(id: string): boolean {
    return isDemoAccountId(id);
  }

  getConnectedAccounts(organizationId: string) {
    const now = new Date();
    const base = {
      organizationId,
      accessToken: 'demo-token',
      refreshToken: null,
      tokenExpiresAt: null,
      status: ConnectionStatus.ACTIVE,
      lastSyncAt: now,
      lastSyncError: null,
      createdAt: now,
      updatedAt: now,
    };

    return [
      {
        ...base,
        id: DEMO_GOOGLE_ADS_ACCOUNT_ID,
        provider: IntegrationProvider.GOOGLE_ADS,
        externalAccountId: '1234567890',
        accountName: 'Demo — Google Ads (TR)',
        metadata: { type: 'ads_account', currency: 'TRY' },
      },
      {
        ...base,
        id: DEMO_GA4_ACCOUNT_ID,
        provider: IntegrationProvider.GA4,
        externalAccountId: '987654321',
        accountName: 'Demo — GA4 Property',
        metadata: { type: 'property', propertyId: '987654321' },
      },
      {
        ...base,
        id: DEMO_GSC_ACCOUNT_ID,
        provider: IntegrationProvider.SEARCH_CONSOLE,
        externalAccountId: 'https://demo-adsphere.example/',
        accountName: 'Demo — Search Console',
        metadata: { siteUrl: 'https://demo-adsphere.example/' },
      },
      {
        ...base,
        id: DEMO_META_ACCOUNT_ID,
        provider: IntegrationProvider.META_ADS,
        externalAccountId: 'act_demo_meta',
        accountName: 'Demo — Meta Ads',
        metadata: { adAccountId: 'act_demo_meta' },
      },
      {
        ...base,
        id: DEMO_CLARITY_ACCOUNT_ID,
        provider: IntegrationProvider.CLARITY,
        externalAccountId: 'demo_clarity_proj',
        accountName: 'Demo — Microsoft Clarity',
        metadata: { projectId: 'demo_clarity_proj' },
      },
    ];
  }

  enrichOrganizations<T extends { id: string; connectedAccounts: Array<{ id: string }> }>(organizations: T[]): T[] {
    return organizations.map((org) => {
      const demoAccounts = this.getConnectedAccounts(org.id);
      const existingIds = new Set(org.connectedAccounts.map((a) => a.id));
      const merged = [
        ...demoAccounts.filter((a) => !existingIds.has(a.id)),
        ...org.connectedAccounts,
      ] as T['connectedAccounts'];
      return { ...org, connectedAccounts: merged };
    });
  }

  getDashboardMetrics() {
    return {
      totalSpend: 48250.75,
      totalClicks: 12450,
      totalImpressions: 285600,
      ctr: 4.36,
      cpc: 3.88,
      cpm: 169.12,
      conversions: 186,
      costPerConversion: 259.41,
      roas: 3.42,
      revenue: 165017.57,
      activeCampaigns: 6,
      pausedCampaigns: 2,
      rejectedAds: 1,
    };
  }

  getRoasPanel() {
    const revenueTrend = this.last30Days().map((date, i) => ({
      date,
      value: 4200 + Math.sin(i / 3) * 800 + i * 120,
    }));
    const profitTrend = revenueTrend.map((r, i) => ({
      date: r.date,
      value: r.value - (1180 + i * 15),
    }));

    return {
      revenue: 165017.57,
      profit: 116766.82,
      roas: 3.42,
      roi: 242.0,
      averageOrderValue: 887.19,
      costPerLead: 259.41,
      costPerSale: 259.41,
      revenueTrend,
      profitTrend,
    };
  }

  getBudgetForecast() {
    return {
      daysUntilBudgetExhausted: 12,
      remainingBudget: 17450,
      projectedMonthlySpend: 61200,
      projectedConversions: 238,
      projectedCpc: 3.92,
      projectedCtr: 4.41,
      dailySpend: 1608.36,
      remainingDays: 7,
      projectedSpendRestOfMonth: 11258.52,
    };
  }

  getPerformanceScore() {
    return {
      totalScore: 78,
      breakdown: {
        ctr: 72,
        cpa: 81,
        cpc: 76,
        conversions: 84,
        qualityScore: 74,
        landingPage: 79,
      },
      metrics: {
        ctr: 4.36,
        cpa: 259.41,
        cpc: 3.88,
        conversions: 186,
        qualityScore: 7.4,
      },
    };
  }

  getCampaigns(page = 1, pageSize = 25, status?: string, search?: string) {
    const all = [
      this.campaignRow('1001', 'Marka — Arama (TR)', 'ENABLED', 8500, 42000, 2100, 42, 98000),
      this.campaignRow('1002', 'Performance Max — Lead', 'ENABLED', 12000, 68000, 3800, 58, 142000),
      this.campaignRow('1003', 'Remarketing — Sepet', 'ENABLED', 4500, 22000, 980, 24, 52000),
      this.campaignRow('1004', 'YouTube — Bilinirlik', 'ENABLED', 6000, 95000, 1200, 8, 78000),
      this.campaignRow('1005', 'Generic — Hizmet Arama', 'ENABLED', 7500, 38000, 2900, 35, 88000),
      this.campaignRow('1006', 'Competitor — Arama', 'PAUSED', 3000, 12000, 640, 11, 31000),
      this.campaignRow('1007', 'Display — Prospecting', 'ENABLED', 2800, 52000, 420, 6, 22000),
      this.campaignRow('1008', 'Lokal — Mağaza Ziyareti', 'PAUSED', 1500, 8000, 510, 9, 18000),
    ];

    let filtered = all;
    if (status) filtered = filtered.filter((c) => c.status === status);
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter((c) => c.name.toLowerCase().includes(q));
    }

    const total = filtered.length;
    const items = filtered.slice((page - 1) * pageSize, page * pageSize);

    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 };
  }

  getGa4Metrics() {
    const metrics = this.last30Days().map((date, i) => {
      const sessions = 820 + Math.round(Math.sin(i / 2.5) * 140) + i * 8;
      const users = Math.round(sessions * 0.78);
      return {
        id: `demo-ga4-${date}`,
        connectedAccountId: DEMO_GA4_ACCOUNT_ID,
        date,
        users,
        sessions,
        pageViews: Math.round(sessions * 2.4),
        conversions: Math.round(sessions * 0.034),
        bounceRate: 42 + (i % 5),
        avgSessionDuration: 142 + i,
        syncedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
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

  getReportSummary(organizationId: string) {
    return {
      organizationId,
      generatedAt: new Date().toISOString(),
      summary: [
        { provider: 'GOOGLE_ADS', label: 'Google Ads', campaigns: 8, spend: 48250.75, conversions: 186 },
        { provider: 'GA4', label: 'Google Analytics 4', sessions: 28450, users: 22180, conversions: 967 },
        { provider: 'SEARCH_CONSOLE', label: 'Search Console', clicks: 8420, impressions: 156000, ctr: 5.4 },
        { provider: 'META_ADS', label: 'Meta Ads', spend: 12400, reach: 98000, conversions: 42 },
        { provider: 'CLARITY', label: 'Microsoft Clarity', sessions: 15600, deadClicks: 320 },
      ],
    };
  }

  getDataQualityReport(organizationId: string) {
    return {
      organizationId,
      score: 82,
      checkedAt: new Date().toISOString(),
      checks: [
        { id: 'stale_sync', label: 'Entegrasyon sync', severity: 'ok', message: 'Tüm demo entegrasyonlar güncel' },
        { id: 'person_contact', label: 'Kişi iletişim bilgisi', severity: 'ok', message: 'Demo kişilerde iletişim dolu' },
        { id: 'quote_person', label: 'Teklif eşleşmesi', severity: 'ok', message: 'Teklifler kişilere bağlı' },
        { id: 'payment_person', label: 'Ödeme eşleşmesi', severity: 'ok', message: 'Ödemeler kişilere eşleşti (demo)' },
        { id: 'missing_utm', label: 'Attribution sinyali', severity: 'ok', message: 'UTM, GCLID ve landing URL mevcut' },
        { id: 'timeline_coverage', label: 'Timeline kapsamı', severity: 'ok', message: 'Marketing + teklif timeline dolu' },
        { id: 'sync_errors', label: 'Sync hataları (24s)', severity: 'ok', message: 'Son 24 saatte hata yok' },
      ],
      summary: { ok: 7, warning: 0, critical: 0 },
    };
  }

  enrichPersonJourney<T extends Parameters<typeof enrichPersonJourney>[0]>(payload: T) {
    return enrichPersonJourney(payload);
  }

  getPersonAttribution(
    personId: string,
    person?: Parameters<typeof getDemoPersonAttribution>[1],
  ) {
    return getDemoPersonAttribution(personId, person);
  }

  getRevenueSummary(days = 30) {
    return getDemoRevenueSummary(days);
  }

  getMonthEndSummary(startDate: string, endDate: string) {
    const base = getDemoRevenueSummary(30);
    const factor = 0.85 + Math.random() * 0.3;
    const adSpend = (base.totals?.adSpend ?? 42000) * factor;
    const paidAmount = (base.totals?.paidAmount ?? 98000) * factor;
    const matching = getDemoMatchingCenterOverview();

    return {
      period: { startDate, endDate },
      generatedAt: new Date().toISOString(),
      matching: {
        totalMatchedPersons: Math.round((matching.stats?.totalMatchedPersons ?? 142) * factor),
        totalMatchedDecisions: Math.round((matching.stats?.totalMatchedDecisions ?? 186) * factor),
        matchedQuotes: Math.round((base.totals?.approvedQuotes ?? 48) * factor),
        pendingReview: matching.stats?.pendingReview ?? 7,
        averageConfidenceScore: matching.stats?.averageConfidenceScore ?? 87,
      },
      revenue: {
        newPersons: Math.round((base.totals?.newPersons ?? 210) * factor),
        quotes: Math.round((base.totals?.quotes ?? 64) * factor),
        approvedQuotes: Math.round((base.totals?.approvedQuotes ?? 48) * factor),
        approvedAmount: (base.totals?.approvedAmount ?? 112000) * factor,
        payments: Math.round((base.totals?.payments ?? 36) * factor),
        paidAmount,
        leads: Math.round((base.totals?.formSubmits ?? 120) * factor),
        formSubmits: Math.round((base.totals?.formSubmits ?? 72) * factor),
        whatsappClicks: Math.round((base.totals?.whatsappClicks ?? 38) * factor),
        phoneClicks: Math.round((base.totals?.phoneClicks ?? 24) * factor),
        totalCalls: Math.round((base.totals?.totalCalls ?? 45) * factor),
        answeredCalls: Math.round((base.totals?.answeredCalls ?? 38) * factor),
      },
      adSpend: {
        google: adSpend * 0.78,
        meta: adSpend * 0.22,
        total: adSpend,
        byProvider: [
          { provider: 'GOOGLE_ADS', accountName: 'Demo Google Ads', spend: adSpend * 0.78 },
          { provider: 'META_ADS', accountName: 'Demo Meta Ads', spend: adSpend * 0.22 },
        ],
      },
      kpis: {
        realRoas: adSpend > 0 ? paidAmount / adSpend : 0,
        netRevenue: paidAmount - adSpend,
        costPerLead: (base.kpis?.costPerLead ?? 185) * factor,
        quoteApprovalRate: base.kpis?.quoteApprovalRate ?? 0.75,
        costPerPayment: adSpend / Math.max(1, Math.round((base.totals?.payments ?? 36) * factor)),
      },
    };
  }

  getChannelBreakdown(days = 30) {
    return getDemoChannelBreakdown(days);
  }

  getAttributionSamples(limit = 10) {
    return getDemoAttributionSamples(limit);
  }

  getPersonsList(
    organizationId: string,
    options?: { search?: string; limit?: number; offset?: number; page?: number },
  ) {
    return getDemoPersonsList(organizationId, options);
  }

  buildPersonJourney(personId: string, organizationId: string) {
    return buildDemoPersonJourney(personId, organizationId);
  }

  getMatchingCenterOverview() {
    return getDemoMatchingCenterOverview();
  }

  getPersonMatchDetail(personId: string) {
    return getDemoPersonMatchDetail(personId);
  }

  getLandingPages() {
    return getDemoLandingPages();
  }

  getFunnel() {
    return getDemoFunnel();
  }

  getKeywords() {
    return getDemoKeywords();
  }

  getUtmMetrics() {
    return getDemoUtm();
  }

  getDeviceMetrics() {
    return getDemoDeviceMetrics();
  }

  getCountryMetrics() {
    return getDemoCountryMetrics();
  }

  getHourlyMetrics() {
    return getDemoHourlyMetrics();
  }

  getAdvertisingContext() {
    const campaigns = this.getCampaigns(1, 8).items.map((c) => ({
      name: c.name,
      status: c.status,
      impressions: c.impressions,
      clicks: c.clicks,
      conversions: c.conversions,
      spend: c.costMicros / 1_000_000,
    }));

    const keywords = this.getKeywords().keywords.slice(0, 10).map((k) => ({
      text: k.keyword,
      clicks: k.clicks,
      spend: k.spend,
      conversions: k.conversions,
      cpa: k.cpa,
    }));

    const ga4 = this.getGa4Metrics().metrics.slice(-14).map((m) => ({
      date: m.date,
      sessions: m.sessions,
      users: m.users,
      conversions: m.conversions,
    }));

    const countries = this.getCountryMetrics().topCountries.map((c) => ({
      countryCode: c.countryCode,
      countryName: c.countryName,
      spend: c.spend,
      conversions: c.conversions,
    }));

    return { campaigns, topKeywords: keywords, ga4Daily: ga4, topCountries: countries };
  }

  private campaignRow(
    campaignId: string,
    name: string,
    status: string,
    budget: number,
    impressions: number,
    clicks: number,
    conversions: number,
    conversionValue: number,
  ) {
    const costMicros = Math.round((clicks * 3.85 + conversions * 40) * 1_000_000);
    const spend = costMicros / 1_000_000;
    return {
      id: `demo-camp-${campaignId}`,
      connectedAccountId: DEMO_GOOGLE_ADS_ACCOUNT_ID,
      campaignId,
      name,
      status,
      budget,
      budgetType: 'DAILY',
      startDate: '2026-01-01',
      endDate: null,
      advertisingChannel: name.includes('YouTube') ? 'VIDEO' : 'SEARCH',
      impressions,
      clicks,
      costMicros,
      conversions,
      conversionValue,
      ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
      averageCpc: clicks > 0 ? spend / clicks : 0,
      syncedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  private last30Days(): string[] {
    const dates: string[] = [];
    const today = new Date();
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().slice(0, 10));
    }
    return dates;
  }
}
