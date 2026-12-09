import { Injectable, Logger } from '@nestjs/common';
import { CallLog, EventSource, MarketingEventType, Prisma, Touchpoint } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import {
  callLogDescription,
  callLogEventType,
  callLogTitle,
  resolveCallLogKind,
  resolveTimelineKind,
} from '../utils/timeline.util';

@Injectable()
export class TimelineRepository {
  private readonly logger = new Logger(TimelineRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  async syncFromTouchpoint(touchpoint: Touchpoint, client?: Prisma.TransactionClient) {
    const db = client ?? this.prisma;
    const kind = resolveTimelineKind(touchpoint);
    const metadata = touchpoint.metadata as { callLogId?: string } | null;
    const callLogId = metadata?.callLogId ?? undefined;

    return db.timelineEntry.upsert({
      where: { touchpointId: touchpoint.id },
      create: {
        organizationId: touchpoint.organizationId,
        personId: touchpoint.personId,
        kind,
        source: touchpoint.source,
        eventType: touchpoint.eventType,
        title: touchpoint.title,
        description: touchpoint.description,
        occurredAt: touchpoint.occurredAt,
        marketingEventId: touchpoint.marketingEventId,
        touchpointId: touchpoint.id,
        callLogId,
        quoteId: touchpoint.quoteId,
        paymentId: touchpoint.paymentId,
        metadata: touchpoint.metadata as object | undefined,
      },
      update: {
        kind,
        source: touchpoint.source,
        eventType: touchpoint.eventType,
        title: touchpoint.title,
        description: touchpoint.description,
        occurredAt: touchpoint.occurredAt,
        marketingEventId: touchpoint.marketingEventId,
        callLogId,
        quoteId: touchpoint.quoteId,
        paymentId: touchpoint.paymentId,
        metadata: touchpoint.metadata as object | undefined,
      },
    });
  }

  async syncFromCallLog(callLog: CallLog) {
    if (!callLog.personId) return null;

    const title = callLogTitle(callLog);
    const description = callLogDescription(callLog);

    return this.prisma.timelineEntry.upsert({
      where: { callLogId: callLog.id },
      create: {
        organizationId: callLog.organizationId,
        personId: callLog.personId,
        kind: resolveCallLogKind(),
        source: EventSource.PHONE,
        eventType: callLogEventType(callLog.answered),
        title,
        description,
        occurredAt: callLog.occurredAt,
        callLogId: callLog.id,
        metadata: {
          answered: callLog.answered,
          durationSec: callLog.durationSec,
          trackingNumber: callLog.trackingNumber,
        },
      },
      update: {
        title,
        description,
        occurredAt: callLog.occurredAt,
        eventType: callLogEventType(callLog.answered),
        metadata: {
          answered: callLog.answered,
          durationSec: callLog.durationSec,
          trackingNumber: callLog.trackingNumber,
        },
      },
    });
  }

  listByPerson(personId: string) {
    return this.prisma.timelineEntry.findMany({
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

  countByPerson(personId: string) {
    return this.prisma.timelineEntry.count({ where: { personId } });
  }

  async backfillOrganization(organizationId: string) {
    const touchpoints = await this.prisma.touchpoint.findMany({
      where: { organizationId },
      orderBy: { occurredAt: 'asc' },
    });

    let fromTouchpoints = 0;
    for (const touchpoint of touchpoints) {
      await this.syncFromTouchpoint(touchpoint);
      fromTouchpoints += 1;
    }

    const callLogs = await this.prisma.callLog.findMany({
      where: { organizationId, personId: { not: null } },
      orderBy: { occurredAt: 'asc' },
    });

    let fromCalls = 0;
    for (const callLog of callLogs) {
      if (!callLog.personId) continue;
      const existing = await this.prisma.timelineEntry.findUnique({
        where: { callLogId: callLog.id },
      });
      if (existing) continue;
      await this.syncFromCallLog(callLog);
      fromCalls += 1;
    }

    const total = await this.prisma.timelineEntry.count({ where: { organizationId } });

    this.logger.log(
      `Timeline backfill org=${organizationId} touchpoints=${fromTouchpoints} calls=${fromCalls} total=${total}`,
    );

    return {
      organizationId,
      touchpointsProcessed: fromTouchpoints,
      callLogsProcessed: fromCalls,
      totalEntries: total,
      syncedAt: new Date().toISOString(),
    };
  }
}
