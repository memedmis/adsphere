import { Injectable } from '@nestjs/common';
import {
  IntegrationProvider,
  MarketingEventType,
  PaymentStatus,
  QuoteStatus,
} from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { AttributionService } from './services/attribution.service';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';

@Injectable()
export class RevenueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly attributionService: AttributionService,
    private readonly demoData: DemoDataService,
  ) {}

  async getExecutiveSummary(organizationId: string, userId: string, days = 30) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    if (this.demoData.isEnabled()) {
      return this.demoData.getRevenueSummary(days);
    }
    const since = this.daysAgo(days);
    const todayStart = this.startOfDay(new Date());

    const [
      newPersons,
      quotes,
      approvedQuotes,
      payments,
      formSubmits,
      whatsappClicks,
      phoneClicks,
      callStats,
      adSpendMicros,
      channelBreakdown,
    ] = await Promise.all([
      this.prisma.person.count({
        where: { organizationId, firstSeenAt: { gte: since } },
      }),
      this.prisma.quote.findMany({
        where: { organizationId, quotedAt: { gte: since } },
      }),
      this.prisma.quote.findMany({
        where: { organizationId, quotedAt: { gte: since }, status: QuoteStatus.APPROVED },
      }),
      this.prisma.payment.findMany({
        where: {
          organizationId,
          paidAt: { gte: since },
          status: PaymentStatus.COMPLETED,
        },
      }),
      this.prisma.marketingEvent.count({
        where: {
          organizationId,
          occurredAt: { gte: since },
          eventType: MarketingEventType.FORM_SUBMIT,
        },
      }),
      this.prisma.marketingEvent.count({
        where: {
          organizationId,
          occurredAt: { gte: since },
          eventType: MarketingEventType.WHATSAPP_CLICK,
        },
      }),
      this.prisma.marketingEvent.count({
        where: {
          organizationId,
          occurredAt: { gte: since },
          eventType: MarketingEventType.PHONE_CLICK,
        },
      }),
      this.getCallStats(organizationId, since),
      this.getAdSpendMicros(organizationId),
      this.attributionService.getChannelBreakdown(organizationId, userId, days),
    ]);

    const todayQuotes = quotes.filter((q) => q.quotedAt >= todayStart);
    const todayApproved = approvedQuotes.filter((q) => q.quotedAt >= todayStart);
    const todayPayments = payments.filter((p) => p.paidAt >= todayStart);
    const totalQuoteAmount = quotes.reduce((sum, q) => sum + q.amount, 0);
    const approvedAmount = approvedQuotes.reduce((sum, q) => sum + q.amount - q.discount, 0);
    const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const todayApprovedAmount = todayApproved.reduce((sum, q) => sum + q.amount - q.discount, 0);
    const todayPaidAmount = todayPayments.reduce((sum, p) => sum + p.amount, 0);
    const adSpend = adSpendMicros / 1_000_000;

    const leads = formSubmits + whatsappClicks + phoneClicks + callStats.answeredCalls;
    const costPerLead = leads > 0 ? adSpend / leads : 0;
    const costPerQuote = quotes.length > 0 ? adSpend / quotes.length : 0;
    const quoteApprovalRate = quotes.length > 0 ? approvedQuotes.length / quotes.length : 0;
    const realRoas = adSpend > 0 ? paidAmount / adSpend : 0;
    const netRevenue = paidAmount - adSpend;

    return {
      periodDays: days,
      today: {
        quotes: todayQuotes.length,
        approvedQuotes: todayApproved.length,
        approvedAmount: todayApprovedAmount,
        payments: todayPayments.length,
        paidAmount: todayPaidAmount,
      },
      totals: {
        newPersons,
        quotes: quotes.length,
        approvedQuotes: approvedQuotes.length,
        payments: payments.length,
        totalQuoteAmount,
        approvedAmount,
        paidAmount,
        formSubmits,
        whatsappClicks,
        phoneClicks,
        adSpend,
        ...callStats,
      },
      kpis: {
        costPerLead,
        costPerQuote,
        quoteApprovalRate,
        realRoas,
        netRevenue,
        costPerApprovedQuote:
          approvedQuotes.length > 0 ? adSpend / approvedQuotes.length : 0,
        costPerPayment: payments.length > 0 ? adSpend / payments.length : 0,
      },
      topChannels: channelBreakdown.channels.slice(0, 5),
    };
  }

  private async getCallStats(organizationId: string, since: Date) {
    const calls = await this.prisma.callLog.findMany({
      where: { organizationId, occurredAt: { gte: since } },
    });
    const answeredCalls = calls.filter((c) => c.answered).length;
    return {
      totalCalls: calls.length,
      answeredCalls,
      missedCalls: calls.length - answeredCalls,
      callAnswerRate: calls.length > 0 ? answeredCalls / calls.length : 0,
    };
  }

  private async getAdSpendMicros(organizationId: string) {
    const accounts = await this.prisma.connectedAccount.findMany({
      where: { organizationId, provider: IntegrationProvider.GOOGLE_ADS },
      select: { id: true },
    });
    if (!accounts.length) return 0;

    const result = await this.prisma.googleAdsCampaign.aggregate({
      where: { connectedAccountId: { in: accounts.map((a) => a.id) } },
      _sum: { costMicros: true },
    });
    return Number(result._sum.costMicros ?? 0);
  }

  private daysAgo(days: number) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  private startOfDay(date: Date) {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
  }
}
