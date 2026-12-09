import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import {
  EventSource,
  MarketingEvent,
  MarketingEventType,
  MatchConfidence,
  Prisma,
} from '@prisma/client';

export interface CreateMarketingEventData {
  organizationId: string;
  personId?: string;
  source: EventSource;
  eventType: MarketingEventType;
  dedupeKey?: string;
  occurredAt: Date;
  sessionId?: string;
  visitorId?: string;
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  msclkid?: string;
  ttclid?: string;
  gaClientId?: string;
  yclid?: string;
  fbclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  landingUrl?: string;
  referrer?: string;
  phone?: string;
  email?: string;
  payload?: Record<string, unknown>;
  matchConfidence?: MatchConfidence;
}

@Injectable()
export class MarketingEventRepository {
  private readonly logger = new Logger(MarketingEventRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateMarketingEventData, client?: Prisma.TransactionClient) {
    const db = client ?? this.prisma;
    return db.marketingEvent.create({
      data: this.toCreateInput(data),
    });
  }

  /**
   * Idempotent create keyed by (organizationId, dedupeKey).
   * A retried delivery returns the original event with `duplicate: true`
   * instead of inserting a second row.
   */
  async createIdempotent(
    data: CreateMarketingEventData,
  ): Promise<{ event: MarketingEvent; duplicate: boolean }> {
    if (!data.dedupeKey) {
      const event = await this.prisma.marketingEvent.create({ data: this.toCreateInput(data) });
      return { event, duplicate: false };
    }

    const existing = await this.prisma.marketingEvent.findUnique({
      where: {
        organizationId_dedupeKey: {
          organizationId: data.organizationId,
          dedupeKey: data.dedupeKey,
        },
      },
    });
    if (existing) {
      this.logger.debug(
        `Duplicate marketing event skipped org=${data.organizationId} key=${data.dedupeKey}`,
      );
      return { event: existing, duplicate: true };
    }

    try {
      const event = await this.prisma.marketingEvent.create({ data: this.toCreateInput(data) });
      return { event, duplicate: false };
    } catch (error) {
      // Concurrent retry raced us on the unique constraint — fetch the winner.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const winner = await this.prisma.marketingEvent.findUnique({
          where: {
            organizationId_dedupeKey: {
              organizationId: data.organizationId,
              dedupeKey: data.dedupeKey,
            },
          },
        });
        if (winner) return { event: winner, duplicate: true };
      }
      throw error;
    }
  }

  listByOrganization(organizationId: string, limit = 50) {
    return this.prisma.marketingEvent.findMany({
      where: { organizationId },
      orderBy: { occurredAt: 'desc' },
      take: limit,
      include: { person: { select: { id: true, displayName: true, primaryPhone: true } } },
    });
  }

  private toCreateInput(data: CreateMarketingEventData): Prisma.MarketingEventUncheckedCreateInput {
    return {
      organizationId: data.organizationId,
      personId: data.personId,
      source: data.source,
      eventType: data.eventType,
      dedupeKey: data.dedupeKey,
      occurredAt: data.occurredAt,
      sessionId: data.sessionId,
      visitorId: data.visitorId,
      gclid: data.gclid,
      gbraid: data.gbraid,
      wbraid: data.wbraid,
      msclkid: data.msclkid,
      ttclid: data.ttclid,
      gaClientId: data.gaClientId,
      yclid: data.yclid,
      fbclid: data.fbclid,
      utmSource: data.utmSource,
      utmMedium: data.utmMedium,
      utmCampaign: data.utmCampaign,
      utmContent: data.utmContent,
      utmTerm: data.utmTerm,
      landingUrl: data.landingUrl,
      referrer: data.referrer,
      phone: data.phone,
      email: data.email,
      payload: data.payload as Prisma.InputJsonValue | undefined,
      matchConfidence: data.matchConfidence,
    };
  }
}
