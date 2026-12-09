import { Injectable } from '@nestjs/common';
import {
  AttributionModel,
  AttributionSnapshotEntity,
  MarketingEventType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { AttributionConfidenceService } from './attribution-confidence.service';

type Touch = {
  id: string;
  occurredAt: Date;
  source: string;
  eventType: MarketingEventType;
  metadata: unknown;
  marketingEvent: {
    gclid: string | null;
    gbraid: string | null;
    wbraid: string | null;
    gaClientId: string | null;
    visitorId: string | null;
    sessionId: string | null;
  } | null;
};

@Injectable()
export class AttributionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly confidence: AttributionConfidenceService,
  ) {}

  /**
   * Snapshots are append-only at the database level (BEFORE UPDATE/DELETE triggers
   * raise an exception in production). Never use `upsert` here — even an empty
   * `update: {}` payload issues a real UPDATE statement and would be rejected by
   * the trigger. Idempotency is achieved by checking-then-creating instead.
   */
  async createSnapshot(input: {
    organizationId: string;
    personId: string;
    entityType: AttributionSnapshotEntity;
    entityId: string;
    timelineEntryId?: string;
    model?: AttributionModel;
    source?: string;
  }) {
    const model = input.model ?? AttributionModel.LAST_TOUCH;
    const idempotencyKey = `${input.entityType}:${input.entityId}:${model}`;

    const existing = await this.prisma.attributionSnapshot.findUnique({
      where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey } },
    });
    if (existing) return existing;

    const computed = await this.computeAttribution(input.organizationId, input.personId, model);

    try {
      return await this.prisma.attributionSnapshot.create({
        data: {
          organizationId: input.organizationId,
          personId: input.personId,
          entityType: input.entityType,
          entityId: input.entityId,
          model,
          confidence: computed.confidence,
          confidenceBreakdown: computed.confidenceBreakdown as unknown as Prisma.InputJsonValue,
          firstTouch: computed.firstTouch,
          lastTouch: computed.lastTouch,
          credits: computed.credits,
          source: input.source ?? 'live',
          idempotencyKey,
          timelineEntryId: input.timelineEntryId,
        },
      });
    } catch (error) {
      // Race: another concurrent caller created the same idempotencyKey first.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const winner = await this.prisma.attributionSnapshot.findUnique({
          where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey } },
        });
        if (winner) return winner;
      }
      throw error;
    }
  }

  async getSnapshots(organizationId: string, model?: AttributionModel) {
    return this.prisma.attributionSnapshot.findMany({
      where: { organizationId, ...(model ? { model } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  /**
   * Pure computation, shared by snapshot creation (immutable, point-in-time) and the
   * Attribution Replay Engine (mutable "current" projection). Never writes anything.
   */
  async computeAttribution(organizationId: string, personId: string, model: AttributionModel) {
    const touches = (await this.prisma.touchpoint.findMany({
      where: { organizationId, personId },
      orderBy: { occurredAt: 'asc' },
      include: { marketingEvent: true },
    })) as Touch[];
    const first = touches[0] ?? null;
    const last = touches.at(-1) ?? null;
    const evidence = {
      gclid: last?.marketingEvent?.gclid,
      gbraid: last?.marketingEvent?.gbraid,
      wbraid: last?.marketingEvent?.wbraid,
      visitorId: last?.marketingEvent?.visitorId,
      gaClientId: last?.marketingEvent?.gaClientId,
      sessionId: last?.marketingEvent?.sessionId,
    };
    return {
      confidence: this.confidence.calculate(evidence),
      confidenceBreakdown: this.confidence.explain(evidence),
      firstTouch: this.serializeTouch(first),
      lastTouch: this.serializeTouch(last),
      credits: this.computeCredits(touches, model),
      touchCount: touches.length,
    };
  }

  private serializeTouch(touch: Touch | null) {
    if (!touch) return { touchpointId: null, source: 'unknown', occurredAt: null };
    return {
      touchpointId: touch.id,
      source: touch.source,
      eventType: touch.eventType,
      occurredAt: touch.occurredAt.toISOString(),
    };
  }

  private computeCredits(touches: Touch[], model: AttributionModel) {
    if (!touches.length) return [];
    if (model === AttributionModel.FIRST_TOUCH) return [{ touchpointId: touches[0].id, credit: 1 }];
    if (model === AttributionModel.LAST_TOUCH) return [{ touchpointId: touches.at(-1)!.id, credit: 1 }];
    if (model === AttributionModel.LINEAR) {
      return touches.map((touch) => ({ touchpointId: touch.id, credit: 1 / touches.length }));
    }
    if (model === AttributionModel.POSITION_BASED && touches.length > 2) {
      const middleCredit = 0.2 / (touches.length - 2);
      return touches.map((touch, index) => ({
        touchpointId: touch.id,
        credit: index === 0 || index === touches.length - 1 ? 0.4 : middleCredit,
      }));
    }
    const newest = touches.at(-1)!.occurredAt.getTime();
    const weights = touches.map((touch) => Math.exp(-(newest - touch.occurredAt.getTime()) / 604800000));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    return touches.map((touch, index) => ({ touchpointId: touch.id, credit: weights[index] / total }));
  }
}
