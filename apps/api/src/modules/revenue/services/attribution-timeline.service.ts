import { Injectable } from '@nestjs/common';
import { EventSource, PaymentStatus } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { TimelineRepository } from '@/modules/events/repositories/timeline.repository';
import type { AttributionTouch } from '../utils/attribution.util';
import {
  conversionMilestone,
  dedupeTouches,
  marketingEventToTouch,
  touchpointToTouch,
} from '../utils/attribution-touch.util';

@Injectable()
export class AttributionTimelineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timelineRepository: TimelineRepository,
  ) {}

  async getPersonAttributionContext(personId: string) {
    const [timelineEntries, marketingTouchpoints, marketingEvents, quotes, payments] =
      await Promise.all([
        this.timelineRepository.listByPerson(personId),
        this.prisma.touchpoint.findMany({
          where: { personId, quoteId: null, paymentId: null },
          include: { marketingEvent: true },
          orderBy: { occurredAt: 'asc' },
        }),
        this.prisma.marketingEvent.findMany({
          where: { personId },
          orderBy: { occurredAt: 'asc' },
        }),
        this.prisma.quote.findMany({
          where: { personId },
          orderBy: { quotedAt: 'asc' },
        }),
        this.prisma.payment.findMany({
          where: { personId, status: PaymentStatus.COMPLETED },
          orderBy: { paidAt: 'asc' },
        }),
      ]);

    let marketingTouches: AttributionTouch[] = marketingTouchpoints
      .map((touchpoint) => touchpointToTouch(touchpoint))
      .filter((touch): touch is AttributionTouch => touch !== null);

    let readModel: 'timeline' | 'marketing_event' | 'touchpoint' = 'touchpoint';

    if (!marketingTouches.length && timelineEntries.length > 0) {
      readModel = 'timeline';
      const eventIds = timelineEntries
        .map((entry) => entry.marketingEventId)
        .filter((id): id is string => Boolean(id));
      const linkedEvents = eventIds.length
        ? await this.prisma.marketingEvent.findMany({ where: { id: { in: eventIds } } })
        : [];
      const eventsById = new Map(linkedEvents.map((event) => [event.id, event]));

      marketingTouches = timelineEntries
        .filter((entry) => entry.kind !== 'QUOTE' && entry.kind !== 'PAYMENT')
        .map((entry) => {
          if (entry.marketingEventId && eventsById.has(entry.marketingEventId)) {
            return marketingEventToTouch(eventsById.get(entry.marketingEventId)!);
          }
          return null;
        })
        .filter((touch): touch is AttributionTouch => touch !== null);
    }

    if (!marketingTouches.length) {
      marketingTouches = marketingEvents.map((event) => marketingEventToTouch(event));
      readModel = 'marketing_event';
    }

    marketingTouches = dedupeTouches(marketingTouches);

    const conversionTouches: AttributionTouch[] = [
      ...quotes.map((quote) =>
        conversionMilestone(quote.quotedAt, EventSource.QUOTE_SYSTEM, 'quote', 'Teklif'),
      ),
      ...payments.map((payment) =>
        conversionMilestone(payment.paidAt, EventSource.PAYMENT_API, 'payment', 'Ödeme'),
      ),
    ].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());

    return {
      readModel,
      marketingTouches,
      conversionTouches,
      quotes,
      payments,
      marketingEventCount: marketingEvents.length,
      timelineEntryCount: timelineEntries.length,
    };
  }
}
