import { UserRole } from '@prisma/client';
import { roleHasPermission, ROLE_PERMISSIONS } from '@/infrastructure/rbac/permissions';
import { buildSyncLogComplete, buildSyncLogError, buildSyncLogStart } from '@/modules/sync/sync-log.helper';

describe('RBAC permissions', () => {
  it('grants ops:read to SUPER_ADMIN and AGENCY', () => {
    expect(roleHasPermission(UserRole.SUPER_ADMIN, 'ops:read')).toBe(true);
    expect(roleHasPermission(UserRole.AGENCY, 'ops:read')).toBe(true);
    expect(roleHasPermission(UserRole.VIEWER, 'ops:read')).toBe(false);
  });

  it('restricts backup:write to SUPER_ADMIN only', () => {
    expect(roleHasPermission(UserRole.SUPER_ADMIN, 'backup:write')).toBe(true);
    expect(roleHasPermission(UserRole.AGENCY, 'backup:write')).toBe(false);
  });

  it('defines permissions for every role', () => {
    for (const role of Object.values(UserRole)) {
      expect(ROLE_PERMISSIONS[role]?.length).toBeGreaterThan(0);
    }
  });
});

describe('sync log helper', () => {
  it('builds start payload with organization and provider', () => {
    const payload = buildSyncLogStart('acc-1', 'org-1', 'GOOGLE_ADS');
    expect(payload.connectedAccountId).toBe('acc-1');
    expect(payload.organizationId).toBe('org-1');
    expect(payload.provider).toBe('GOOGLE_ADS');
    expect(payload.status).toBe('running');
  });

  it('computes duration on complete and error', () => {
    const startedAt = new Date(Date.now() - 500);
    const complete = buildSyncLogComplete(10, startedAt);
    const error = buildSyncLogError('failed', startedAt);
    expect(complete.status).toBe('completed');
    expect(complete.recordsProcessed).toBe(10);
    expect(complete.durationMs).toBeGreaterThanOrEqual(500);
    expect(error.status).toBe('error');
    expect(error.errorMessage).toBe('failed');
  });
});
