import { Injectable } from '@nestjs/common';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class LandingPagesService extends AnalyticsBaseService {
  async getLandingPages(organizationId: string, userId: string, filters: AnalyticsFilters) {
    return this.withReportCache('ga4', organizationId, filters, () =>
      this.computeLandingPages(organizationId, userId, filters),
    );
  }

  private async computeLandingPages(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const accountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      undefined,
      filters.connectedAccountId,
    );
    if (!accountIds.length) return { pages: [], totals: null };

    const rows = await this.prisma.ga4LandingPageMetric.findMany({
      where: {
        connectedAccountId: { in: accountIds },
        ...(this.buildDateFilter(filters) ? { date: this.buildDateFilter(filters) } : {}),
        ...(filters.country && filters.country !== 'all' ? { country: filters.country } : {}),
        ...(filters.campaign && filters.campaign !== 'all' ? { campaign: filters.campaign } : {}),
        ...(filters.device && filters.device !== 'all' ? { device: filters.device } : {}),
      },
      orderBy: { sessions: 'desc' },
    });

    const aggregated = new Map<string, (typeof rows)[0] & { pagePath: string }>();
    for (const row of rows) {
      const key = row.pagePath;
      const existing = aggregated.get(key);
      if (!existing) {
        aggregated.set(key, { ...row });
        continue;
      }
      existing.sessions += row.sessions;
      existing.users += row.users;
      existing.bounceRate = (existing.bounceRate + row.bounceRate) / 2;
      existing.avgEngagementTime = (existing.avgEngagementTime + row.avgEngagementTime) / 2;
      existing.scrollPercent = (existing.scrollPercent + row.scrollPercent) / 2;
      existing.ctaClicks += row.ctaClicks;
      existing.whatsappClicks += row.whatsappClicks;
      existing.formSubmits += row.formSubmits;
      existing.phoneClicks += row.phoneClicks;
      existing.conversions += row.conversions;
      existing.conversionRate =
        existing.sessions > 0 ? (existing.conversions / existing.sessions) * 100 : 0;
    }

    const pages = Array.from(aggregated.values()).map((p) => ({
      pagePath: p.pagePath,
      sessions: p.sessions,
      users: p.users,
      bounceRate: p.bounceRate,
      avgEngagementTime: p.avgEngagementTime,
      scrollPercent: p.scrollPercent,
      ctaClicks: p.ctaClicks,
      whatsappClicks: p.whatsappClicks,
      formSubmits: p.formSubmits,
      phoneClicks: p.phoneClicks,
      conversions: p.conversions,
      conversionRate: p.conversionRate,
    }));

    return {
      pages,
      chart: {
        categories: pages.slice(0, 10).map((p) => p.pagePath.slice(0, 40)),
        sessions: pages.slice(0, 10).map((p) => p.sessions),
        conversions: pages.slice(0, 10).map((p) => p.conversions),
      },
      filters: {
        countries: [...new Set(rows.map((r) => r.country))].filter((c) => c !== 'all'),
        campaigns: [...new Set(rows.map((r) => r.campaign))].filter((c) => c !== 'all'),
        devices: [...new Set(rows.map((r) => r.device))].filter((d) => d !== 'all'),
      },
    };
  }
}
