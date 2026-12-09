import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class FunnelService extends AnalyticsBaseService {
  async getFunnel(organizationId: string, userId: string, filters: AnalyticsFilters) {
    return this.withReportCache('analytics', organizationId, filters, () =>
      this.computeFunnel(organizationId, userId, filters),
    );
  }

  private async computeFunnel(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const adsAccountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GOOGLE_ADS,
      filters.connectedAccountId,
    );
    const ga4AccountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GA4,
      filters.connectedAccountId,
    );

    const dateFilter = this.buildDateFilter(filters);

    const campaigns = adsAccountIds.length
      ? await this.prisma.googleAdsCampaign.findMany({
          where: { connectedAccountId: { in: adsAccountIds } },
        })
      : [];

    const impressions = campaigns.reduce((s, c) => s + Number(c.impressions), 0);
    const clicks = campaigns.reduce((s, c) => s + Number(c.clicks), 0);

    const landingPages = ga4AccountIds.length
      ? await this.prisma.ga4LandingPageMetric.findMany({
          where: {
            connectedAccountId: { in: ga4AccountIds },
            ...(dateFilter ? { date: dateFilter } : {}),
          },
        })
      : [];

    const landingSessions = landingPages.reduce((s, p) => s + p.sessions, 0);
    const ctaClicks = landingPages.reduce((s, p) => s + p.ctaClicks, 0);
    const whatsappClicks = landingPages.reduce((s, p) => s + p.whatsappClicks, 0);
    const leads = landingPages.reduce(
      (s, p) => s + p.formSubmits + p.phoneClicks + p.whatsappClicks,
      0,
    );
    const offers = landingPages.reduce((s, p) => s + p.conversions, 0);
    const sales = campaigns.reduce((s, c) => s + c.conversions, 0);

    const stages = [
      { name: 'Impression', value: impressions },
      { name: 'Click', value: clicks },
      { name: 'Landing Page', value: landingSessions || clicks },
      { name: 'CTA Click', value: ctaClicks },
      { name: 'WhatsApp', value: whatsappClicks },
      { name: 'Lead', value: leads },
      { name: 'Offer', value: offers },
      { name: 'Sale', value: sales },
    ];

    const funnel = stages.map((stage, index) => {
      const prev = index === 0 ? stage.value : stages[index - 1].value;
      const dropOff = prev > 0 ? ((prev - stage.value) / prev) * 100 : 0;
      const percentOfTop = stages[0].value > 0 ? (stage.value / stages[0].value) * 100 : 0;
      return {
        ...stage,
        percentOfTop,
        dropOffRate: index === 0 ? 0 : dropOff,
      };
    });

    return { funnel };
  }
}
