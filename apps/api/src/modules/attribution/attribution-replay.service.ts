import { Injectable, Logger } from '@nestjs/common';
import { AttributionModel, AttributionSnapshotEntity, Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { AttributionService } from './attribution.service';
import { MetricsService } from '@/common/observability/metrics.service';

export type ReplayScope = 'ENTITY' | 'VISITOR' | 'CAMPAIGN' | 'DATE_RANGE' | 'FULL';

export interface ReplayRequest {
  organizationId: string;
  scope: ReplayScope;
  dryRun: boolean;
  triggeredBy?: string;
  entityType?: AttributionSnapshotEntity;
  entityId?: string;
  visitorId?: string;
  campaign?: string;
  from?: Date;
  to?: Date;
}

export interface ReplayReport {
  runId: string;
  scope: ReplayScope;
  dryRun: boolean;
  targeted: number;
  updated: number;
  unchanged: number;
  errors: number;
  conflicts: number;
  items: Array<{
    personId: string;
    entityType: AttributionSnapshotEntity;
    entityId: string;
    model: AttributionModel;
    previousConfidence: number | null;
    newConfidence: number;
    changed: boolean;
    conflict: boolean;
    error?: string;
  }>;
}

/**
 * Attribution Replay Engine. Recomputes attribution ONLY on the mutable
 * `CurrentAttribution` projection — the immutable `AttributionSnapshot` rows
 * created at Lead/Quote/Sale/Invoice/Payment time are never read-write here,
 * they are only used as the initial seed list of (person, entity) pairs to
 * recompute (new touchpoints/identity resolution may have since improved the
 * picture — the historical snapshot stays exactly as it was).
 */
@Injectable()
export class AttributionReplayService {
  private readonly logger = new Logger(AttributionReplayService.name);
  private readonly algorithmVersion = 1;

  constructor(
    private readonly prisma: PrismaService,
    private readonly attribution: AttributionService,
    private readonly metrics: MetricsService,
  ) {}

  async replay(request: ReplayRequest): Promise<ReplayReport> {
    const startedAt = Date.now();
    const run = await this.prisma.attributionReplayRun.create({
      data: {
        organizationId: request.organizationId,
        scope: request.scope,
        scopeParams: this.serializeParams(request) as unknown as Prisma.InputJsonValue,
        dryRun: request.dryRun,
        status: 'RUNNING',
        triggeredBy: request.triggeredBy,
      },
    });

    try {
      const targets = await this.resolveTargets(request);
      const items: ReplayReport['items'] = [];
      let updated = 0;
      let unchanged = 0;
      let errors = 0;
      let conflicts = 0;

      for (const target of targets) {
        try {
          const previous = await this.prisma.currentAttribution.findUnique({
            where: {
              organizationId_entityType_entityId_model: {
                organizationId: request.organizationId,
                entityType: target.entityType,
                entityId: target.entityId,
                model: target.model,
              },
            },
          });

          const computed = await this.attribution.computeAttribution(
            request.organizationId,
            target.personId,
            target.model,
          );

          const changed = !previous || previous.confidence !== computed.confidence;
          // A "conflict" is surfaced (not blocked) whenever a prior replay result exists
          // and this run disagrees with it — the manager reviews it, nothing is silently overwritten history-wise.
          const conflict = Boolean(previous) && changed;

          if (!request.dryRun) {
            await this.prisma.currentAttribution.upsert({
              where: {
                organizationId_entityType_entityId_model: {
                  organizationId: request.organizationId,
                  entityType: target.entityType,
                  entityId: target.entityId,
                  model: target.model,
                },
              },
              create: {
                organizationId: request.organizationId,
                personId: target.personId,
                entityType: target.entityType,
                entityId: target.entityId,
                model: target.model,
                confidence: computed.confidence,
                confidenceBreakdown: computed.confidenceBreakdown as unknown as Prisma.InputJsonValue,
                credits: computed.credits as unknown as Prisma.InputJsonValue,
                algorithmVersion: this.algorithmVersion,
                replayBatchId: run.id,
                computedAt: new Date(),
              },
              update: {
                confidence: computed.confidence,
                confidenceBreakdown: computed.confidenceBreakdown as unknown as Prisma.InputJsonValue,
                credits: computed.credits as unknown as Prisma.InputJsonValue,
                algorithmVersion: this.algorithmVersion,
                replayBatchId: run.id,
                computedAt: new Date(),
              },
            });
          }

          if (changed) updated += 1;
          else unchanged += 1;
          if (conflict) conflicts += 1;

          items.push({
            personId: target.personId,
            entityType: target.entityType,
            entityId: target.entityId,
            model: target.model,
            previousConfidence: previous?.confidence ?? null,
            newConfidence: computed.confidence,
            changed,
            conflict,
          });
        } catch (error) {
          errors += 1;
          items.push({
            personId: target.personId,
            entityType: target.entityType,
            entityId: target.entityId,
            model: target.model,
            previousConfidence: null,
            newConfidence: 0,
            changed: false,
            conflict: false,
            error: error instanceof Error ? error.message : 'Unknown replay error',
          });
        }
      }

      const report: ReplayReport = {
        runId: run.id,
        scope: request.scope,
        dryRun: request.dryRun,
        targeted: targets.length,
        updated,
        unchanged,
        errors,
        conflicts,
        items: items.slice(0, 500),
      };

      await this.prisma.attributionReplayRun.update({
        where: { id: run.id },
        data: {
          status: 'COMPLETED',
          finishedAt: new Date(),
          updatedCount: updated,
          errorCount: errors,
          conflictCount: conflicts,
          report: report as unknown as Prisma.InputJsonValue,
        },
      });

      this.metrics.observeHistogram('attribution_replay_duration_ms', Date.now() - startedAt);
      this.metrics.incrementCounter('attribution_replay_runs_total');
      this.metrics.incrementCounter('attribution_replay_updated_total', updated);
      this.metrics.incrementCounter('attribution_replay_errors_total', errors);

      return report;
    } catch (error) {
      await this.prisma.attributionReplayRun.update({
        where: { id: run.id },
        data: { status: 'FAILED', finishedAt: new Date() },
      });
      throw error;
    }
  }

  async getRuns(organizationId: string) {
    return this.prisma.attributionReplayRun.findMany({
      where: { organizationId },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });
  }

  async getRun(organizationId: string, runId: string) {
    return this.prisma.attributionReplayRun.findFirst({ where: { id: runId, organizationId } });
  }

  private serializeParams(request: ReplayRequest) {
    return {
      entityType: request.entityType,
      entityId: request.entityId,
      visitorId: request.visitorId,
      campaign: request.campaign,
      from: request.from?.toISOString(),
      to: request.to?.toISOString(),
    };
  }

  private async resolveTargets(
    request: ReplayRequest,
  ): Promise<Array<{ personId: string; entityType: AttributionSnapshotEntity; entityId: string; model: AttributionModel }>> {
    const { organizationId } = request;

    if (request.scope === 'ENTITY') {
      if (!request.entityType || !request.entityId) return [];
      const snapshot = await this.prisma.attributionSnapshot.findFirst({
        where: { organizationId, entityType: request.entityType, entityId: request.entityId },
        orderBy: { createdAt: 'desc' },
      });
      if (!snapshot) return [];
      return [{ personId: snapshot.personId, entityType: snapshot.entityType, entityId: snapshot.entityId, model: snapshot.model }];
    }

    const where: Prisma.AttributionSnapshotWhereInput = { organizationId };

    if (request.scope === 'VISITOR' && request.visitorId) {
      const visitor = await this.prisma.visitor.findFirst({ where: { id: request.visitorId, organizationId } });
      if (!visitor?.personId) return [];
      where.personId = visitor.personId;
    }

    if (request.scope === 'DATE_RANGE') {
      where.createdAt = {
        ...(request.from ? { gte: request.from } : {}),
        ...(request.to ? { lte: request.to } : {}),
      };
    }

    const snapshots = await this.prisma.attributionSnapshot.findMany({
      where,
      select: { personId: true, entityType: true, entityId: true, model: true, id: true },
      take: 2000,
      orderBy: { createdAt: 'desc' },
    });

    if (request.scope === 'CAMPAIGN' && request.campaign) {
      const filtered: typeof snapshots = [];
      for (const snapshot of snapshots) {
        const touches = await this.prisma.touchpoint.findMany({
          where: { organizationId, personId: snapshot.personId },
          include: { marketingEvent: { select: { utmCampaign: true } } },
        });
        if (touches.some((t) => t.marketingEvent?.utmCampaign === request.campaign)) {
          filtered.push(snapshot);
        }
      }
      return this.dedupe(filtered);
    }

    return this.dedupe(snapshots);
  }

  private dedupe<T extends { personId: string; entityType: AttributionSnapshotEntity; entityId: string; model: AttributionModel }>(
    rows: T[],
  ): T[] {
    const seen = new Set<string>();
    const result: T[] = [];
    for (const row of rows) {
      const key = `${row.entityType}:${row.entityId}:${row.model}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(row);
    }
    return result;
  }
}
