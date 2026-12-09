import { SyncHistoryService } from '@/modules/enterprise/services/sync-history.service';

describe('SyncHistoryService', () => {
  it('returns empty list when organization has no sync activity', async () => {
    const prisma = {
      connectedAccount: { findMany: jest.fn().mockResolvedValue([]) },
      syncLog: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    } as never;
    const organizationAccess = { verifyAccess: jest.fn().mockResolvedValue(undefined) } as never;
    const service = new SyncHistoryService(prisma, organizationAccess);

    const result = await service.list('org-1', 'user-1');
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
  });
});
