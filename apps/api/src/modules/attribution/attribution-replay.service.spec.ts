import { AttributionModel, AttributionSnapshotEntity } from '@prisma/client';
import { AttributionReplayService } from './attribution-replay.service';

function mockMetrics() {
  return { incrementCounter: jest.fn(), observeHistogram: jest.fn(), setGauge: jest.fn() } as never;
}

function buildTargetSnapshots() {
  return [
    { id: 'snap-1', personId: 'person-1', entityType: AttributionSnapshotEntity.LEAD, entityId: 'lead-1', model: AttributionModel.LAST_TOUCH },
    { id: 'snap-2', personId: 'person-2', entityType: AttributionSnapshotEntity.QUOTE, entityId: 'quote-1', model: AttributionModel.LAST_TOUCH },
  ];
}

function mockPrisma(snapshots = buildTargetSnapshots()) {
  return {
    attributionReplayRun: {
      create: jest.fn().mockResolvedValue({ id: 'run-1' }),
      update: jest.fn().mockResolvedValue({}),
    },
    attributionSnapshot: {
      findMany: jest.fn().mockResolvedValue(snapshots),
      findFirst: jest.fn().mockResolvedValue(snapshots[0] ?? null),
      // Deliberately no `update`/`create`/`delete` mocked — if the replay engine ever
      // touches the immutable snapshot table, the test blows up with "not a function".
    },
    currentAttribution: {
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue({}),
    },
    touchpoint: { findMany: jest.fn().mockResolvedValue([]) },
    visitor: { findFirst: jest.fn().mockResolvedValue(null) },
  } as never;
}

function mockAttribution(confidenceByPerson: Record<string, number> = {}) {
  return {
    computeAttribution: jest.fn().mockImplementation((_orgId: string, personId: string) =>
      Promise.resolve({
        confidence: confidenceByPerson[personId] ?? 80,
        confidenceBreakdown: [],
        firstTouch: {},
        lastTouch: {},
        credits: [],
      }),
    ),
  } as never;
}

describe('AttributionReplayService.replay (immutability + dry-run guarantees)', () => {
  it('dry-run never mutates CurrentAttribution and never touches the immutable AttributionSnapshot table', async () => {
    const prisma = mockPrisma();
    const attribution = mockAttribution();
    const service = new AttributionReplayService(prisma, attribution, mockMetrics());

    const report = await service.replay({ organizationId: 'org-1', scope: 'FULL', dryRun: true });

    expect(report.dryRun).toBe(true);
    expect(report.targeted).toBe(2);
    expect((prisma as any).currentAttribution.upsert).not.toHaveBeenCalled();
    // Only the replay run bookkeeping row is written; the snapshot table is read-only here.
    expect((prisma as any).attributionReplayRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'COMPLETED' }) }),
    );
  });

  it('apply mode (dryRun=false) writes recomputed results only to CurrentAttribution, never to AttributionSnapshot', async () => {
    const prisma = mockPrisma();
    const attribution = mockAttribution();
    const service = new AttributionReplayService(prisma, attribution, mockMetrics());

    const report = await service.replay({ organizationId: 'org-1', scope: 'FULL', dryRun: false });

    expect(report.dryRun).toBe(false);
    expect((prisma as any).currentAttribution.upsert).toHaveBeenCalledTimes(2);
  });

  it('reports updated vs unchanged correctly based on whether confidence actually changed', async () => {
    const prisma = mockPrisma();
    (prisma as any).currentAttribution.findUnique = jest
      .fn()
      .mockResolvedValueOnce({ confidence: 80 }) // person-1: same as computed -> unchanged
      .mockResolvedValueOnce({ confidence: 40 }); // person-2: differs -> updated + conflict
    const attribution = mockAttribution({ 'person-1': 80, 'person-2': 95 });
    const service = new AttributionReplayService(prisma, attribution, mockMetrics());

    const report = await service.replay({ organizationId: 'org-1', scope: 'FULL', dryRun: true });

    expect(report.unchanged).toBe(1);
    expect(report.updated).toBe(1);
    expect(report.conflicts).toBe(1); // a prior CurrentAttribution existed and disagreed
  });

  it('isolates a per-target failure: one bad computeAttribution call is counted as an error without aborting the whole batch', async () => {
    const prisma = mockPrisma();
    const attribution = {
      computeAttribution: jest
        .fn()
        .mockRejectedValueOnce(new Error('touchpoint lookup failed'))
        .mockResolvedValueOnce({ confidence: 90, confidenceBreakdown: [], firstTouch: {}, lastTouch: {}, credits: [] }),
    } as never;
    const service = new AttributionReplayService(prisma, attribution, mockMetrics());

    const report = await service.replay({ organizationId: 'org-1', scope: 'FULL', dryRun: true });

    expect(report.errors).toBe(1);
    expect(report.items.find((i) => i.error)).toBeDefined();
    expect(report.targeted).toBe(2); // the second target still ran despite the first one failing
  });

  it('marks the run FAILED and re-throws if target resolution itself blows up (e.g. DB error)', async () => {
    const prisma = mockPrisma();
    (prisma as any).attributionSnapshot.findMany = jest.fn().mockRejectedValue(new Error('db unreachable'));
    const service = new AttributionReplayService(prisma, mockAttribution(), mockMetrics());

    await expect(service.replay({ organizationId: 'org-1', scope: 'FULL', dryRun: true })).rejects.toThrow(
      'db unreachable',
    );
    expect((prisma as any).attributionReplayRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED' }) }),
    );
  });

  it('ENTITY scope with no matching snapshot targets nothing (graceful empty result, not an error)', async () => {
    const prisma = mockPrisma();
    (prisma as any).attributionSnapshot.findFirst = jest.fn().mockResolvedValue(null);
    const service = new AttributionReplayService(prisma, mockAttribution(), mockMetrics());

    const report = await service.replay({
      organizationId: 'org-1',
      scope: 'ENTITY',
      entityType: AttributionSnapshotEntity.LEAD,
      entityId: 'lead-does-not-exist',
      dryRun: true,
    });

    expect(report.targeted).toBe(0);
    expect(report.errors).toBe(0);
  });
});
