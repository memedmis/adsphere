import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { EventSource, MarketingEvent, MarketingEventType, Prisma } from '@prisma/client';
import { TimelineRepository } from './timeline.repository';

@Injectable()
export class TouchpointRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timelineRepository: TimelineRepository,
  ) {}

  async create(
    data: {
      organizationId: string;
      personId: string;
      marketingEventId?: string;
      quoteId?: string;
      paymentId?: string;
      visitorId?: string;
      sessionId?: string;
      source: EventSource;
      eventType: MarketingEventType;
      title: string;
      description?: string;
      occurredAt: Date;
      metadata?: Record<string, unknown>;
    },
    client?: Prisma.TransactionClient,
  ) {
    const db = client ?? this.prisma;
    const touchpoint = await db.touchpoint.create({
      data: {
        organizationId: data.organizationId,
        personId: data.personId,
        marketingEventId: data.marketingEventId,
        quoteId: data.quoteId,
        paymentId: data.paymentId,
        visitorId: data.visitorId,
        sessionId: data.sessionId,
        source: data.source,
        eventType: data.eventType,
        title: data.title,
        description: data.description,
        occurredAt: data.occurredAt,
        metadata: data.metadata as object | undefined,
      },
    });

    await this.timelineRepository.syncFromTouchpoint(touchpoint, client);
    return touchpoint;
  }

  async upsertForQuote(
    data: {
      organizationId: string;
      personId: string;
      quoteId: string;
      source: EventSource;
      eventType: MarketingEventType;
      title: string;
      description?: string;
      occurredAt: Date;
      metadata?: Record<string, unknown>;
    },
    client?: Prisma.TransactionClient,
  ) {
    const db = client ?? this.prisma;
    const existing = await db.touchpoint.findFirst({
      where: { quoteId: data.quoteId, eventType: data.eventType },
    });

    if (existing) {
      const touchpoint = await db.touchpoint.update({
        where: { id: existing.id },
        data: {
          personId: data.personId,
          title: data.title,
          description: data.description,
          occurredAt: data.occurredAt,
          metadata: data.metadata as object | undefined,
        },
      });
      await this.timelineRepository.syncFromTouchpoint(touchpoint, client);
      return touchpoint;
    }

    return this.create(data, client);
  }

  async upsertForPayment(
    data: {
      organizationId: string;
      personId: string;
      paymentId: string;
      source: EventSource;
      eventType: MarketingEventType;
      title: string;
      description?: string;
      occurredAt: Date;
      metadata?: Record<string, unknown>;
    },
    client?: Prisma.TransactionClient,
  ) {
    const db = client ?? this.prisma;
    const existing = await db.touchpoint.findFirst({
      where: { paymentId: data.paymentId, eventType: data.eventType },
    });

    if (existing) {
      const touchpoint = await db.touchpoint.update({
        where: { id: existing.id },
        data: {
          personId: data.personId,
          title: data.title,
          description: data.description,
          occurredAt: data.occurredAt,
          metadata: data.metadata as object | undefined,
        },
      });
      await this.timelineRepository.syncFromTouchpoint(touchpoint, client);
      return touchpoint;
    }

    return this.create(data, client);
  }

  async dedupeConversionTouchpoints(organizationId: string) {
    const conversionTouchpoints = await this.prisma.touchpoint.findMany({
      where: {
        organizationId,
        OR: [{ quoteId: { not: null } }, { paymentId: { not: null } }],
      },
      orderBy: { createdAt: 'asc' },
    });

    const groups = new Map<string, typeof conversionTouchpoints>();
    for (const touchpoint of conversionTouchpoints) {
      const key = touchpoint.quoteId
        ? `quote:${touchpoint.quoteId}:${touchpoint.eventType}`
        : `payment:${touchpoint.paymentId}:${touchpoint.eventType}`;
      const list = groups.get(key) ?? [];
      list.push(touchpoint);
      groups.set(key, list);
    }

    let removed = 0;
    for (const [, list] of groups) {
      if (list.length <= 1) continue;
      const [, ...duplicates] = list;
      for (const touchpoint of duplicates) {
        await this.prisma.timelineEntry.deleteMany({ where: { touchpointId: touchpoint.id } });
        await this.prisma.touchpoint.delete({ where: { id: touchpoint.id } });
        removed += 1;
      }
    }

    return { organizationId, removed };
  }

  async linkOrphanMarketingEvents(
    organizationId: string,
    personId: string,
    phone?: string | null,
    email?: string | null,
  ): Promise<{ linked: number; earliestEvent: MarketingEvent | null }> {
    const filters: Array<{ phone?: string; email?: string }> = [];
    if (phone) filters.push({ phone });
    if (email) filters.push({ email });
    if (!filters.length) return { linked: 0, earliestEvent: null };

    const orphans = await this.prisma.marketingEvent.findMany({
      where: {
        organizationId,
        personId: null,
        OR: filters,
      },
      orderBy: { occurredAt: 'asc' },
    });

    if (!orphans.length) return { linked: 0, earliestEvent: null };

    for (const event of orphans) {
      await this.prisma.marketingEvent.update({
        where: { id: event.id },
        data: { personId },
      });

      const touchpoints = await this.prisma.touchpoint.findMany({
        where: { marketingEventId: event.id },
      });

      for (const touchpoint of touchpoints) {
        const updated = await this.prisma.touchpoint.update({
          where: { id: touchpoint.id },
          data: { personId },
        });
        await this.timelineRepository.syncFromTouchpoint(updated);
      }
    }

    return { linked: orphans.length, earliestEvent: orphans[0] ?? null };
  }

  listByPerson(personId: string) {
    return this.prisma.touchpoint.findMany({
      where: { personId },
      orderBy: { occurredAt: 'asc' },
      include: {
        quote: {
          select: {
            id: true,
            externalQuoteId: true,
            amount: true,
            currency: true,
            status: true,
            offering: true,
          },
        },
        payment: {
          select: {
            id: true,
            externalPaymentId: true,
            amount: true,
            currency: true,
            status: true,
            offering: true,
          },
        },
      },
    });
  }
}
