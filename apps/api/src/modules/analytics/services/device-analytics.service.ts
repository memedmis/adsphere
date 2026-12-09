import { Injectable } from '@nestjs/common';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class DeviceAnalyticsService extends AnalyticsBaseService {
  async getDeviceMetrics(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const accountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      undefined,
      filters.connectedAccountId,
    );
    if (!accountIds.length) return { devices: [] };

    const rows = await this.prisma.googleAdsDeviceMetric.findMany({
      where: {
        connectedAccountId: { in: accountIds },
        ...(this.buildDateFilter(filters) ? { date: this.buildDateFilter(filters) } : {}),
        ...(filters.device && filters.device !== 'all' ? { device: filters.device } : {}),
      },
    });

    const aggregated = new Map<string, (typeof rows)[0]>();
    for (const row of rows) {
      const key = row.device;
      const existing = aggregated.get(key);
      if (!existing) {
        aggregated.set(key, { ...row });
        continue;
      }
      existing.spend += row.spend;
      existing.conversions += row.conversions;
      existing.sessions += row.sessions;
      existing.ctr = (existing.ctr + row.ctr) / 2;
      existing.bounceRate = (existing.bounceRate + row.bounceRate) / 2;
      existing.cpa = existing.conversions > 0 ? existing.spend / existing.conversions : 0;
    }

    const devices = Array.from(aggregated.values()).map((d) => ({
      device: d.device,
      spend: d.spend,
      ctr: d.ctr,
      cpa: d.cpa,
      conversions: d.conversions,
      sessions: d.sessions,
      bounceRate: d.bounceRate,
    }));

    return {
      devices,
      chart: {
        categories: devices.map((d) => d.device),
        spend: devices.map((d) => d.spend),
        conversions: devices.map((d) => d.conversions),
      },
    };
  }
}
