import { BadRequestException, Injectable } from '@nestjs/common';
import {
  IntegrationProvider,
  MarketingEventType,
  MatchDecisionOutcome,
  PaymentStatus,
  QuoteStatus,
} from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';

export type MonthEndSummaryResult = {
  period: { startDate: string; endDate: string };
  generatedAt: string;
  matching: {
    totalMatchedPersons: number;
    totalMatchedDecisions: number;
    matchedQuotes: number;
    pendingReview: number;
    averageConfidenceScore: number;
  };
  revenue: {
    newPersons: number;
    quotes: number;
    approvedQuotes: number;
    approvedAmount: number;
    payments: number;
    paidAmount: number;
    leads: number;
    formSubmits: number;
    whatsappClicks: number;
    phoneClicks: number;
    totalCalls: number;
    answeredCalls: number;
  };
  adSpend: {
    google: number;
    meta: number;
    total: number;
    byProvider: Array<{ provider: string; accountName: string; spend: number }>;
  };
  kpis: {
    realRoas: number;
    netRevenue: number;
    costPerLead: number;
    quoteApprovalRate: number;
    costPerPayment: number;
  };
};

@Injectable()
export class MonthEndSummaryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly demoData: DemoDataService,
  ) {}

  async getSummary(
    organizationId: string,
    userId: string,
    startDate: string,
    endDate: string,
  ): Promise<MonthEndSummaryResult> {
    if (!startDate || !endDate) {
      throw new BadRequestException('startDate ve endDate zorunludur (YYYY-MM-DD)');
    }

    await this.organizationAccess.verifyAccess(organizationId, userId);

    if (this.demoData.isEnabled()) {
      return this.demoData.getMonthEndSummary(startDate, endDate);
    }

    const range = this.buildDateRange(startDate, endDate);

    const [
      newPersons,
      quotes,
      approvedQuotes,
      payments,
      formSubmits,
      whatsappClicks,
      phoneClicks,
      callStats,
      matchingStats,
      matchedQuotes,
      adSpend,
    ] = await Promise.all([
      this.prisma.person.count({
        where: { organizationId, firstSeenAt: { gte: range.start, lte: range.end } },
      }),
      this.prisma.quote.findMany({
        where: { organizationId, quotedAt: { gte: range.start, lte: range.end } },
      }),
      this.prisma.quote.findMany({
        where: {
          organizationId,
          quotedAt: { gte: range.start, lte: range.end },
          status: QuoteStatus.APPROVED,
        },
      }),
      this.prisma.payment.findMany({
        where: {
          organizationId,
          paidAt: { gte: range.start, lte: range.end },
          status: PaymentStatus.COMPLETED,
        },
      }),
      this.prisma.marketingEvent.count({
        where: {
          organizationId,
          occurredAt: { gte: range.start, lte: range.end },
          eventType: MarketingEventType.FORM_SUBMIT,
        },
      }),
      this.prisma.marketingEvent.count({
        where: {
          organizationId,
          occurredAt: { gte: range.start, lte: range.end },
          eventType: MarketingEventType.WHATSAPP_CLICK,
        },
      }),
      this.prisma.marketingEvent.count({
        where: {
          organizationId,
          occurredAt: { gte: range.start, lte: range.end },
          eventType: MarketingEventType.PHONE_CLICK,
        },
      }),
      this.getCallStats(organizationId, range.start, range.end),
      this.getMatchingStats(organizationId, range.start, range.end),
      this.prisma.quote.count({
        where: {
          organizationId,
          personId: { not: null },
          quotedAt: { gte: range.start, lte: range.end },
        },
      }),
      this.getPeriodAdSpend(organizationId, startDate, endDate),
    ]);

    const approvedAmount = approvedQuotes.reduce((sum, q) => sum + q.amount - q.discount, 0);
    const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const leads = formSubmits + whatsappClicks + phoneClicks + callStats.answeredCalls;
    const adSpendTotal = adSpend.total;
    const quoteApprovalRate = quotes.length > 0 ? approvedQuotes.length / quotes.length : 0;

    return {
      period: { startDate, endDate },
      generatedAt: new Date().toISOString(),
      matching: {
        ...matchingStats,
        matchedQuotes,
      },
      revenue: {
        newPersons,
        quotes: quotes.length,
        approvedQuotes: approvedQuotes.length,
        approvedAmount,
        payments: payments.length,
        paidAmount,
        leads,
        formSubmits,
        whatsappClicks,
        phoneClicks,
        totalCalls: callStats.totalCalls,
        answeredCalls: callStats.answeredCalls,
      },
      adSpend,
      kpis: {
        realRoas: adSpendTotal > 0 ? paidAmount / adSpendTotal : 0,
        netRevenue: paidAmount - adSpendTotal,
        costPerLead: leads > 0 ? adSpendTotal / leads : 0,
        quoteApprovalRate,
        costPerPayment: payments.length > 0 ? adSpendTotal / payments.length : 0,
      },
    };
  }

  private buildDateRange(startDate: string, endDate: string) {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  private async getCallStats(organizationId: string, start: Date, end: Date) {
    const calls = await this.prisma.callLog.findMany({
      where: { organizationId, occurredAt: { gte: start, lte: end } },
    });
    const answeredCalls = calls.filter((c) => c.answered).length;
    return {
      totalCalls: calls.length,
      answeredCalls,
    };
  }

  private async getMatchingStats(organizationId: string, start: Date, end: Date) {
    const dateFilter = { gte: start, lte: end };

    const [totalMatchedDecisions, pendingReview, avgScore, matchedPersonGroups] =
      await Promise.all([
        this.prisma.matchDecision.count({
          where: {
            organizationId,
            outcome: MatchDecisionOutcome.MATCHED,
            createdAt: dateFilter,
          },
        }),
        this.prisma.matchDecision.count({
          where: {
            organizationId,
            outcome: MatchDecisionOutcome.PENDING_REVIEW,
            createdAt: dateFilter,
          },
        }),
        this.prisma.matchDecision.aggregate({
          where: { organizationId, score: { gt: 0 }, createdAt: dateFilter },
          _avg: { score: true },
        }),
        this.prisma.matchDecision.groupBy({
          by: ['personId'],
          where: {
            organizationId,
            outcome: MatchDecisionOutcome.MATCHED,
            personId: { not: null },
            createdAt: dateFilter,
          },
        }),
      ]);

    return {
      totalMatchedPersons: matchedPersonGroups.length,
      totalMatchedDecisions,
      pendingReview,
      averageConfidenceScore: Math.round(avgScore._avg.score ?? 0),
    };
  }

  private async getPeriodAdSpend(
    organizationId: string,
    startDate: string,
    endDate: string,
  ): Promise<MonthEndSummaryResult['adSpend']> {
    const accounts = await this.prisma.connectedAccount.findMany({
      where: { organizationId, status: 'ACTIVE' },
      select: { id: true, provider: true, accountName: true },
    });

    const dateFilter = { gte: startDate, lte: endDate };
    let google = 0;
    let meta = 0;
    const byProvider: MonthEndSummaryResult['adSpend']['byProvider'] = [];

    for (const account of accounts) {
      if (account.provider === IntegrationProvider.GOOGLE_ADS) {
        const hourlyAgg = await this.prisma.googleAdsHourlyMetric.aggregate({
          where: { connectedAccountId: account.id, date: dateFilter },
          _sum: { spend: true },
        });
        let spend = hourlyAgg._sum.spend ?? 0;

        if (spend === 0) {
          const campaignAgg = await this.prisma.googleAdsCampaign.aggregate({
            where: { connectedAccountId: account.id },
            _sum: { costMicros: true },
          });
          spend = Number(campaignAgg._sum.costMicros ?? 0) / 1_000_000;
        }

        google += spend;
        if (spend > 0) {
          byProvider.push({
            provider: 'GOOGLE_ADS',
            accountName: account.accountName ?? 'Google Ads',
            spend,
          });
        }
      }

      if (account.provider === IntegrationProvider.META_ADS) {
        const metaAgg = await this.prisma.metaCampaignInsight.aggregate({
          where: { connectedAccountId: account.id, date: dateFilter },
          _sum: { spend: true },
        });
        const spend = metaAgg._sum.spend ?? 0;
        meta += spend;
        if (spend > 0) {
          byProvider.push({
            provider: 'META_ADS',
            accountName: account.accountName ?? 'Meta Ads',
            spend,
          });
        }
      }
    }

    return {
      google,
      meta,
      total: google + meta,
      byProvider,
    };
  }
}
