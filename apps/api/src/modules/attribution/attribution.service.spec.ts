import { AttributionModel, AttributionSnapshotEntity, Prisma } from '@prisma/client';
import { AttributionService } from './attribution.service';
import { AttributionConfidenceService } from './attribution-confidence.service';

function buildInput() {
  return {
    organizationId: 'org-1',
    personId: 'person-1',
    entityType: AttributionSnapshotEntity.LEAD,
    entityId: 'lead-1',
  };
}

describe('AttributionService.createSnapshot (immutability + idempotency)', () => {
  it('creates exactly one snapshot and never calls update() — snapshots are append-only', async () => {
    const prisma = {
      attributionSnapshot: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'snap-1', ...data })),
        // Intentionally no `update` mock: if application code ever calls it, the test
        // fails with "update is not a function", proving no UPDATE path exists here.
      },
      touchpoint: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;

    const service = new AttributionService(prisma, new AttributionConfidenceService());
    const result = await service.createSnapshot(buildInput());

    expect(result).toMatchObject({ id: 'snap-1', entityId: 'lead-1' });
    expect((prisma as any).attributionSnapshot.create).toHaveBeenCalledTimes(1);
  });

  it('is idempotent: calling twice with the same entity/model returns the existing snapshot without creating a duplicate', async () => {
    const existingSnapshot = { id: 'snap-existing', entityId: 'lead-1', confidence: 80 };
    const prisma = {
      attributionSnapshot: {
        findUnique: jest.fn().mockResolvedValue(existingSnapshot),
        create: jest.fn(),
      },
      touchpoint: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;

    const service = new AttributionService(prisma, new AttributionConfidenceService());
    const result = await service.createSnapshot(buildInput());

    expect(result).toBe(existingSnapshot);
    expect((prisma as any).attributionSnapshot.create).not.toHaveBeenCalled();
  });

  it('handles the concurrent-writer race (unique constraint P2002) by returning the winner instead of throwing', async () => {
    const winner = { id: 'snap-winner', entityId: 'lead-1' };
    const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '6.11.1',
    });

    const findUnique = jest
      .fn()
      .mockResolvedValueOnce(null) // first check: nothing exists yet
      .mockResolvedValueOnce(winner); // after the race, the concurrent writer's row is now visible

    const prisma = {
      attributionSnapshot: {
        findUnique,
        create: jest.fn().mockRejectedValue(p2002),
      },
      touchpoint: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;

    const service = new AttributionService(prisma, new AttributionConfidenceService());
    const result = await service.createSnapshot(buildInput());

    expect(result).toBe(winner);
  });

  it('re-throws non-P2002 errors instead of silently swallowing them', async () => {
    const dbError = new Error('connection terminated unexpectedly');
    const prisma = {
      attributionSnapshot: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(dbError),
      },
      touchpoint: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;

    const service = new AttributionService(prisma, new AttributionConfidenceService());

    await expect(service.createSnapshot(buildInput())).rejects.toThrow('connection terminated unexpectedly');
  });

  it('persists the full explainable confidenceBreakdown alongside the single confidence score', async () => {
    const prisma = {
      attributionSnapshot: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'snap-2', ...data })),
      },
      touchpoint: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'tp-1',
            occurredAt: new Date('2026-01-01T00:00:00.000Z'),
            source: 'GOOGLE_ADS',
            eventType: 'LANDING_PAGE_VIEW',
            metadata: null,
            marketingEvent: { gclid: 'g1', gbraid: null, wbraid: null, gaClientId: null, visitorId: null, sessionId: null },
          },
        ]),
      },
    } as never;

    const service = new AttributionService(prisma, new AttributionConfidenceService());
    const result = await service.createSnapshot({ ...buildInput(), model: AttributionModel.LAST_TOUCH });

    expect(result.confidence).toBe(100);
    expect(Array.isArray(result.confidenceBreakdown)).toBe(true);
    const gclidSignal = (result.confidenceBreakdown as Array<{ signal: string; matched: boolean }>).find(
      (s) => s.signal === 'Gclid',
    );
    expect(gclidSignal?.matched).toBe(true);
  });
});
