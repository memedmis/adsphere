import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class PerformanceScoreService extends AnalyticsBaseService {
  async getPerformanceScore(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const accountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GOOGLE_ADS,
      filters.connectedAccountId,
    );

    const campaigns = accountIds.length
      ? await this.prisma.googleAdsCampaign.findMany({
          where: { connectedAccountId: { in: accountIds } },
        })
      : [];

    const keywords = accountIds.length
      ? await this.prisma.googleAdsKeyword.findMany({
          where: { connectedAccountId: { in: accountIds } },
        })
      : [];

    const landingPages = accountIds.length
      ? await this.prisma.ga4LandingPageMetric.findMany({
          where: { connectedAccountId: { in: accountIds } },
        })
      : [];

    const totalImpressions = campaigns.reduce((s, c) => s + Number(c.impressions), 0);
    const totalClicks = campaigns.reduce((s, c) => s + Number(c.clicks), 0);
    const totalSpend = campaigns.reduce((s, c) => s + Number(c.costMicros) / 1_000_000, 0);
    const totalConversions = campaigns.reduce((s, c) => s + c.conversions, 0);

    const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;
    const cpc = totalClicks > 0 ? totalSpend / totalClicks : 0;
    const cpa = totalConversions > 0 ? totalSpend / totalConversions : 0;
    const avgQuality =
      keywords.length > 0
        ? keywords.reduce((s, k) => s + (k.qualityScore || 0), 0) / keywords.length
        : 0;
    const landingScore =
      landingPages.length > 0
        ? landingPages.reduce((s, p) => s + (100 - p.bounceRate), 0) / landingPages.length
        : 50;

    const scorePart = (value: number, good: number, max: number) =>
      Math.min(100, Math.max(0, (value / good) * max));

    const breakdown = {
      ctr: Math.min(100, ctr * 10),
      cpa: cpa > 0 ? Math.max(0, 100 - cpa * 2) : 50,
      cpc: cpc > 0 ? Math.max(0, 100 - cpc * 5) : 50,
      conversions: Math.min(100, totalConversions * 5),
      qualityScore: avgQuality * 10,
      landingPage: Math.min(100, landingScore),
    };

    const weights = { ctr: 0.15, cpa: 0.2, cpc: 0.15, conversions: 0.2, qualityScore: 0.15, landingPage: 0.15 };
    const totalScore = Math.round(
      breakdown.ctr * weights.ctr +
        breakdown.cpa * weights.cpa +
        breakdown.cpc * weights.cpc +
        breakdown.conversions * weights.conversions +
        breakdown.qualityScore * weights.qualityScore +
        breakdown.landingPage * weights.landingPage,
    );

    return {
      totalScore,
      breakdown,
      metrics: { ctr, cpa, cpc, conversions: totalConversions, qualityScore: avgQuality },
    };
  }
}
