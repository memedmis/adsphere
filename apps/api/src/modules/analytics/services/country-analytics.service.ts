import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class CountryAnalyticsService extends AnalyticsBaseService {
  async getCountryMetrics(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const accountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GOOGLE_ADS,
      filters.connectedAccountId,
    );
    if (!accountIds.length) return { countries: [], topCountries: [] };

    const rows = await this.prisma.googleAdsCountryMetric.findMany({
      where: {
        connectedAccountId: { in: accountIds },
        ...(this.buildDateFilter(filters) ? { date: this.buildDateFilter(filters) } : {}),
        ...(filters.country && filters.country !== 'all'
          ? { countryCode: filters.country }
          : {}),
      },
    });

    const aggregated = new Map<string, (typeof rows)[0]>();
    for (const row of rows) {
      const key = row.countryCode;
      const existing = aggregated.get(key);
      if (!existing) {
        aggregated.set(key, { ...row });
        continue;
      }
      existing.spend += row.spend;
      existing.clicks += row.clicks;
      existing.conversions += row.conversions;
      existing.sessions += row.sessions;
      existing.revenue += row.revenue;
      existing.ctr = (existing.ctr + row.ctr) / 2;
    }

    const countries = Array.from(aggregated.values())
      .map((c) => ({
        countryCode: c.countryCode,
        countryName: c.countryName,
        spend: c.spend,
        ctr: c.ctr,
        clicks: c.clicks,
        conversions: c.conversions,
        sessions: c.sessions,
        revenue: c.revenue,
      }))
      .sort((a, b) => b.spend - a.spend);

    return {
      countries,
      topCountries: countries.slice(0, 10),
      map: {
        categories: countries.slice(0, 15).map((c) => c.countryCode),
        spend: countries.slice(0, 15).map((c) => c.spend),
        conversions: countries.slice(0, 15).map((c) => c.conversions),
      },
    };
  }
}
