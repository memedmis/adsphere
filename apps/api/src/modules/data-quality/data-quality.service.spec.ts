import { DataQualityService } from './data-quality.service';

function buildMockPrisma() {
  const remediationStore = new Map<string, unknown>();

  return {
    marketingEvent: {
      findMany: jest.fn().mockImplementation(({ where }: { where: Record<string, unknown> }) => {
        if (where.eventType === 'LEAD_CREATED') return Promise.resolve([]);
        if (where.gclid) {
          return Promise.resolve([{ id: 'evt-1', gclid: 'gclid-1', personId: 'person-1' }]);
        }
        return Promise.resolve([]);
      }),
      findFirst: jest.fn().mockResolvedValue({ utmCampaign: 'brand-campaign', utmSource: 'google', utmMedium: 'cpc' }),
      update: jest.fn().mockResolvedValue({}),
    },
    attributionSnapshot: { findFirst: jest.fn().mockResolvedValue(null) },
    offlineConversion: { findMany: jest.fn().mockResolvedValue([]) },
    visitor: { groupBy: jest.fn().mockResolvedValue([]) },
    dataQualityRemediation: {
      findUnique: jest.fn().mockImplementation(({ where }: { where: { organizationId_checkId_entityId: { checkId: string; entityId: string } } }) => {
        const key = `${where.organizationId_checkId_entityId.checkId}:${where.organizationId_checkId_entityId.entityId}`;
        return Promise.resolve(remediationStore.get(key) ?? null);
      }),
      create: jest.fn().mockImplementation(({ data }: { data: { checkId: string; entityId: string } }) => {
        const key = `${data.checkId}:${data.entityId}`;
        remediationStore.set(key, { id: key, ...data });
        return Promise.resolve({ id: key, ...data });
      }),
    },
  };
}

function buildService(prisma: ReturnType<typeof buildMockPrisma>) {
  const organizationAccess = { verifyAccess: jest.fn().mockResolvedValue(undefined) } as never;
  const notificationsService = { create: jest.fn() } as never;
  const demoData = { isEnabled: jest.fn().mockReturnValue(false) } as never;
  const attributionService = { createSnapshot: jest.fn().mockResolvedValue({ id: 'snap-1' }) } as never;
  const offlineConversionsService = {
    retry: jest.fn().mockResolvedValue(undefined),
    sweepDueRetries: jest.fn().mockResolvedValue({ swept: 0 }),
  } as never;

  return new DataQualityService(
    prisma as never,
    organizationAccess,
    notificationsService,
    demoData,
    attributionService,
    offlineConversionsService,
  );
}

describe('DataQualityService.runRemediation (auto-fix + idempotency)', () => {
  it('backfills a missing campaign from a sibling event sharing the same gclid on the first run', async () => {
    const prisma = buildMockPrisma();
    const service = buildService(prisma);

    const [campaignResult] = await service.runRemediation('org-1');

    expect(campaignResult.action).toBe('retry_attribution_campaign');
    expect(campaignResult.applied).toBe(1);
    expect(prisma.marketingEvent.update).toHaveBeenCalledWith({
      where: { id: 'evt-1' },
      data: { utmCampaign: 'brand-campaign', utmSource: 'google', utmMedium: 'cpc' },
    });
  });

  it('is idempotent: running remediation twice for the same event does not re-apply or double count', async () => {
    const prisma = buildMockPrisma();
    const service = buildService(prisma);

    const [firstRun] = await service.runRemediation('org-1');
    const [secondRun] = await service.runRemediation('org-1');

    expect(firstRun.applied).toBe(1);
    expect(secondRun.applied).toBe(0); // already remediated — recordRemediation short-circuits
    expect(prisma.marketingEvent.update).toHaveBeenCalledTimes(1); // never re-applied
  });

  it('does not crash and reports zero applied when there is nothing to remediate', async () => {
    const prisma = buildMockPrisma();
    prisma.marketingEvent.findMany.mockResolvedValue([]);
    const service = buildService(prisma);

    const results = await service.runRemediation('org-1');

    for (const result of results) {
      expect(result.applied).toBe(0);
    }
  });

  it('requeues a stuck PENDING offline conversion exactly once even if remediation runs twice', async () => {
    const prisma = buildMockPrisma();
    prisma.offlineConversion.findMany.mockResolvedValue([{ id: 'conv-stuck' }] as never);
    const organizationAccess = { verifyAccess: jest.fn().mockResolvedValue(undefined) } as never;
    const notificationsService = { create: jest.fn() } as never;
    const demoData = { isEnabled: jest.fn().mockReturnValue(false) } as never;
    const attributionService = { createSnapshot: jest.fn() } as never;
    const offlineConversionsService = {
      retry: jest.fn().mockResolvedValue(undefined),
      sweepDueRetries: jest.fn().mockResolvedValue({ swept: 0 }),
    };

    const service = new DataQualityService(
      prisma as never,
      organizationAccess,
      notificationsService,
      demoData,
      attributionService,
      offlineConversionsService as never,
    );

    await service.runRemediation('org-1');
    await service.runRemediation('org-1');

    expect(offlineConversionsService.retry).toHaveBeenCalledTimes(1);
    expect(offlineConversionsService.retry).toHaveBeenCalledWith('org-1', 'conv-stuck');
  });

  it('skips remediation entirely in demo mode (never mutates demo data)', async () => {
    const prisma = buildMockPrisma();
    const organizationAccess = { verifyAccess: jest.fn().mockResolvedValue(undefined) } as never;
    const notificationsService = { create: jest.fn() } as never;
    const demoData = { isEnabled: jest.fn().mockReturnValue(true) } as never;
    const attributionService = { createSnapshot: jest.fn() } as never;
    const offlineConversionsService = { retry: jest.fn(), sweepDueRetries: jest.fn() } as never;

    const service = new DataQualityService(
      prisma as never,
      organizationAccess,
      notificationsService,
      demoData,
      attributionService,
      offlineConversionsService,
    );

    const results = await service.runRemediation('org-1', 'user-1');

    expect(results).toEqual([{ action: 'skipped_demo_mode', applied: 0, skipped: 0, details: [] }]);
    expect(prisma.marketingEvent.findMany).not.toHaveBeenCalled();
  });
});
