import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class HourlyAnalyticsService extends AnalyticsBaseService {
  async getHourlyMetrics(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const accountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GOOGLE_ADS,
      filters.connectedAccountId,
    );
    if (!accountIds.length) return { hourly: [], heatmap: [] };

    const rows = await this.prisma.googleAdsHourlyMetric.findMany({
      where: {
        connectedAccountId: { in: accountIds },
        ...(this.buildDateFilter(filters) ? { date: this.buildDateFilter(filters) } : {}),
      },
    });

    const byHour = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      spend: 0,
      clicks: 0,
      ctr: 0,
      conversions: 0,
      count: 0,
    }));

    for (const row of rows) {
      const bucket = byHour[row.hour];
      if (!bucket) continue;
      bucket.spend += row.spend;
      bucket.clicks += row.clicks;
      bucket.conversions += row.conversions;
      bucket.ctr += row.ctr;
      bucket.count += 1;
    }

    const hourly = byHour.map((b) => ({
      hour: b.hour,
      spend: b.spend,
      clicks: b.clicks,
      ctr: b.count > 0 ? b.ctr / b.count : 0,
      conversions: b.conversions,
    }));

    const dates = [...new Set(rows.map((r) => r.date))].slice(0, 7);
    const heatmap = dates.flatMap((date) =>
      Array.from({ length: 24 }, (_, hour) => {
        const match = rows.find((r) => r.date === date && r.hour === hour);
        return {
          date,
          hour,
          value: match?.spend || 0,
        };
      }),
    );

    return { hourly, heatmap };
  }
}
