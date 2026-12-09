import { Injectable, NotFoundException } from '@nestjs/common';
import { PaymentStatus, QuoteStatus } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { PersonRepository } from '@/modules/identity/repositories/person.repository';
import {
  canonicalPersonToFirstTouch,
  resolveChannel,
} from '../utils/attribution.util';
import {
  hasMarketingSignal,
  pickFirstMarketingTouch,
  pickLastMarketingTouch,
} from '../utils/attribution-touch.util';
import { AttributionTimelineService } from './attribution-timeline.service';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';

@Injectable()
export class AttributionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly personRepository: PersonRepository,
    private readonly attributionTimelineService: AttributionTimelineService,
    private readonly demoData: DemoDataService,
  ) {}

  async getPersonAttribution(personId: string, userId: string) {
    const person = await this.personRepository.findById(personId);
    if (!person) throw new NotFoundException('Kişi bulunamadı');
    await this.organizationAccess.verifyAccess(person.organizationId, userId);

    if (this.demoData.isEnabled()) {
      return this.demoData.getPersonAttribution(personId, person);
    }

    const context = await this.attributionTimelineService.getPersonAttributionContext(personId);
    const { marketingTouches, conversionTouches, quotes, payments, readModel } = context;

    const firstQuoteAt = quotes[0]?.quotedAt;
    const firstPaymentAt = payments[0]?.paidAt;

    const canonicalFirst = canonicalPersonToFirstTouch(person);
    const firstTouch =
      canonicalFirst ??
      pickFirstMarketingTouch(marketingTouches) ??
      null;
    const firstTouchReadModel = canonicalFirst
      ? 'canonical_person'
      : readModel === 'timeline'
        ? 'timeline'
        : 'marketing_event';

    const lastTouchBeforeQuote = pickLastMarketingTouch(
      marketingTouches,
      firstQuoteAt ?? undefined,
    );
    const lastTouchBeforePayment = pickLastMarketingTouch(
      marketingTouches,
      firstPaymentAt ?? undefined,
    );
    const lastTouchOverall = pickLastMarketingTouch(marketingTouches);

    const channelPath = [
      ...new Set(
        marketingTouches
          .filter(hasMarketingSignal)
          .map((touch) =>
            resolveChannel({
              source: touch.source,
              utmSource: touch.utmSource,
              utmMedium: touch.utmMedium,
              utmCampaign: touch.utmCampaign,
              gclid: touch.gclid,
              gbraid: touch.gbraid,
              wbraid: touch.wbraid,
              yclid: touch.yclid,
              fbclid: touch.fbclid,
            }),
          ),
      ),
    ];

    const approvedQuotes = quotes.filter((q) => q.status === QuoteStatus.APPROVED);
    const paidTotal = payments.reduce((sum, payment) => sum + payment.amount, 0);

    return {
      personId,
      attributionReadModel: readModel,
      firstTouch,
      firstTouchReadModel,
      lastTouchBeforeQuote,
      lastTouchBeforePayment,
      lastTouch: lastTouchOverall,
      channelPath,
      touchCount: marketingTouches.length,
      quoteCount: quotes.length,
      approvedQuoteCount: approvedQuotes.length,
      paymentCount: payments.length,
      paidTotal,
      conversionPath: conversionTouches,
      canonicalAttribution: person.firstTouchAt
        ? {
            firstTouchAt: person.firstTouchAt,
            firstUtmSource: person.firstUtmSource,
            firstUtmMedium: person.firstUtmMedium,
            firstUtmCampaign: person.firstUtmCampaign,
            firstGclid: person.firstGclid,
            firstLandingUrl: person.firstLandingUrl,
            gaClientId: person.gaClientId,
            lastGaSessionId: person.lastGaSessionId,
            attributionSyncedAt: person.attributionSyncedAt,
          }
        : null,
      dataQuality: {
        hasMarketingTouches: marketingTouches.length > 0,
        hasQuotes: quotes.length > 0,
        hasPayments: payments.length > 0,
        missingUtm: marketingTouches.length > 0 && !marketingTouches.some(hasMarketingSignal),
        timelineEntries: context.timelineEntryCount,
        marketingEvents: context.marketingEventCount,
      },
    };
  }

  async getChannelBreakdown(organizationId: string, userId: string, days = 30) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    if (this.demoData.isEnabled()) {
      return this.demoData.getChannelBreakdown(days);
    }
    const since = this.daysAgo(days);

    const persons = await this.prisma.person.findMany({
      where: { organizationId, firstSeenAt: { gte: since } },
      include: {
        quotes: { where: { quotedAt: { gte: since } } },
        payments: {
          where: { paidAt: { gte: since }, status: PaymentStatus.COMPLETED },
        },
      },
    });

    const channelStats = new Map<
      string,
      {
        persons: number;
        quotes: number;
        approvedQuotes: number;
        approvedAmount: number;
        paidAmount: number;
      }
    >();

    for (const person of persons) {
      const context = await this.attributionTimelineService.getPersonAttributionContext(person.id);
      const first =
        canonicalPersonToFirstTouch(person) ??
        pickFirstMarketingTouch(context.marketingTouches);
      const channel = first?.channel ?? 'Bilinmiyor';

      const row = channelStats.get(channel) ?? {
        persons: 0,
        quotes: 0,
        approvedQuotes: 0,
        approvedAmount: 0,
        paidAmount: 0,
      };

      row.persons += 1;
      for (const quote of person.quotes) {
        row.quotes += 1;
        if (quote.status === QuoteStatus.APPROVED) {
          row.approvedQuotes += 1;
          row.approvedAmount += quote.amount - quote.discount;
        }
      }
      row.paidAmount += person.payments.reduce((sum, payment) => sum + payment.amount, 0);
      channelStats.set(channel, row);
    }

    const events = await this.prisma.marketingEvent.findMany({
      where: {
        organizationId,
        occurredAt: { gte: since },
        personId: { not: null },
      },
    });

    const eventCounts = events.reduce<Record<string, number>>((acc, event) => {
      const key = event.eventType;
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    return {
      periodDays: days,
      attributionReadModel: 'timeline_preferred',
      channels: [...channelStats.entries()]
        .map(([channel, stats]) => ({ channel, ...stats }))
        .sort((a, b) => b.approvedAmount - a.approvedAmount),
      eventCounts,
    };
  }

  async getAttributionSamples(organizationId: string, userId: string, limit = 10) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    if (this.demoData.isEnabled()) {
      return this.demoData.getAttributionSamples(limit);
    }

    const persons = await this.prisma.person.findMany({
      where: { organizationId },
      orderBy: { lastSeenAt: 'desc' },
      take: limit,
      include: {
        quotes: { orderBy: { quotedAt: 'desc' }, take: 1 },
        payments: {
          where: { status: PaymentStatus.COMPLETED },
          orderBy: { paidAt: 'desc' },
          take: 1,
        },
      },
    });

    return Promise.all(
      persons.map(async (person) => {
        const context = await this.attributionTimelineService.getPersonAttributionContext(person.id);
        const resolvedFirst =
          canonicalPersonToFirstTouch(person) ??
          pickFirstMarketingTouch(context.marketingTouches);

        return {
          personId: person.id,
          displayName: person.displayName ?? person.primaryPhone ?? person.primaryEmail,
          firstTouch: resolvedFirst,
          lastTouch: pickLastMarketingTouch(context.marketingTouches),
          latestQuote: person.quotes[0]
            ? {
                amount: person.quotes[0].amount,
                status: person.quotes[0].status,
                offering: person.quotes[0].offering,
              }
            : null,
          latestPayment: person.payments[0]
            ? {
                amount: person.payments[0].amount,
                status: person.payments[0].status,
              }
            : null,
        };
      }),
    );
  }

  private daysAgo(days: number) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(0, 0, 0, 0);
    return date;
  }
}
