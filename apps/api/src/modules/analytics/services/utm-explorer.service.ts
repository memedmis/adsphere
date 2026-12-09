import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class UtmExplorerService extends AnalyticsBaseService {
  async getUtmMetrics(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const ga4Ids = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GA4,
      filters.connectedAccountId,
    );
    const adsIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GOOGLE_ADS,
      filters.connectedAccountId,
    );

    const rows = ga4Ids.length
      ? await this.prisma.ga4UtmMetric.findMany({
          where: {
            connectedAccountId: { in: ga4Ids },
            ...(this.buildDateFilter(filters) ? { date: this.buildDateFilter(filters) } : {}),
          },
        })
      : [];

    const adsSpend = adsIds.length
      ? await this.prisma.googleAdsCampaign.findMany({
          where: { connectedAccountId: { in: adsIds } },
        })
      : [];
    const totalSpend = adsSpend.reduce((s, c) => s + Number(c.costMicros) / 1_000_000, 0);
    const totalClicks = adsSpend.reduce((s, c) => s + Number(c.clicks), 0);

    const aggregated = new Map<string, (typeof rows)[0]>();
    for (const row of rows) {
      const key = `${row.utmSource}|${row.utmMedium}|${row.utmCampaign}|${row.utmContent}|${row.utmTerm}|${row.gclid}`;
      const existing = aggregated.get(key);
      if (!existing) {
        aggregated.set(key, { ...row });
        continue;
      }
      existing.sessions += row.sessions;
      existing.users += row.users;
      existing.conversions += row.conversions;
    }

    const totalSessions = rows.reduce((s, r) => s + r.sessions, 0);
    const utmRows = Array.from(aggregated.values()).map((r) => {
      const costShare = totalSessions > 0 ? (r.sessions / totalSessions) * totalSpend : 0;
      const clicksShare = totalSessions > 0 ? Math.round((r.sessions / totalSessions) * totalClicks) : 0;
      const ctr = clicksShare > 0 && r.sessions > 0 ? (clicksShare / r.sessions) * 100 : 0;
      const cpc = clicksShare > 0 ? costShare / clicksShare : 0;
      return {
        utmSource: r.utmSource,
        utmMedium: r.utmMedium,
        utmCampaign: r.utmCampaign,
        utmContent: r.utmContent,
        utmTerm: r.utmTerm,
        gclid: r.gclid,
        sessions: r.sessions,
        users: r.users,
        conversions: r.conversions,
        cost: costShare,
        clicks: clicksShare,
        ctr,
        cpc,
      };
    });

    return {
      rows: utmRows.sort((a, b) => b.sessions - a.sessions),
      chart: {
        categories: utmRows.slice(0, 8).map((r) => r.utmCampaign),
        sessions: utmRows.slice(0, 8).map((r) => r.sessions),
        conversions: utmRows.slice(0, 8).map((r) => r.conversions),
      },
    };
  }
}
