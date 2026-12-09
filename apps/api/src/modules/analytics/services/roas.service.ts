import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class RoasService extends AnalyticsBaseService {
  async getRoasPanel(organizationId: string, userId: string, filters: AnalyticsFilters) {
    return this.withReportCache('google-ads', organizationId, filters, () =>
      this.computeRoasPanel(organizationId, userId, filters),
    );
  }

  private async computeRoasPanel(organizationId: string, userId: string, filters: AnalyticsFilters) {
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

    const spend = campaigns.reduce((s, c) => s + Number(c.costMicros) / 1_000_000, 0);
    const revenue = campaigns.reduce((s, c) => s + c.conversionValue, 0);
    const conversions = campaigns.reduce((s, c) => s + c.conversions, 0);
    const profit = revenue - spend;
    const roas = spend > 0 ? revenue / spend : 0;
    const roi = spend > 0 ? (profit / spend) * 100 : 0;
    const averageOrderValue = conversions > 0 ? revenue / conversions : 0;
    const costPerLead = conversions > 0 ? spend / conversions : 0;
    const costPerSale = costPerLead;

    const dailyMetrics = accountIds.length
      ? await this.prisma.ga4DailyMetric.findMany({
          where: {
            connectedAccountId: { in: accountIds },
            ...(this.buildDateFilter(filters) ? { date: this.buildDateFilter(filters) } : {}),
          },
          orderBy: { date: 'asc' },
        })
      : [];

    const revenueTrend = dailyMetrics.map((m) => ({
      date: m.date,
      value: m.conversions,
    }));

    const spendByDate = new Map<string, number>();
    for (const c of campaigns) {
      const key = c.syncedAt.toISOString().slice(0, 10);
      spendByDate.set(key, (spendByDate.get(key) || 0) + Number(c.costMicros) / 1_000_000);
    }

    const profitTrend = revenueTrend.map((r) => ({
      date: r.date,
      value: r.value - (spendByDate.get(r.date) || spend / Math.max(revenueTrend.length, 1)),
    }));

    return {
      revenue,
      profit,
      roas,
      roi,
      averageOrderValue,
      costPerLead,
      costPerSale,
      revenueTrend,
      profitTrend,
    };
  }
}
