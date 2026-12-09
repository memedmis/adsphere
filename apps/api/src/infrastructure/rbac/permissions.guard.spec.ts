import { Test } from '@nestjs/testing';
import { PermissionsGuard } from '@/infrastructure/rbac/permissions.guard';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { PERMISSIONS_KEY } from '@/infrastructure/rbac/permissions';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let reflector: Reflector;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [PermissionsGuard, Reflector],
    }).compile();
    guard = module.get(PermissionsGuard);
    reflector = module.get(Reflector);
  });

  it('allows access when no permissions required', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ user: { role: UserRole.VIEWER } }) }),
    } as never;
    expect(guard.canActivate(context)).toBe(true);
  });

  it('denies viewer for ops:write', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['ops:write']);
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ user: { role: UserRole.VIEWER } }) }),
    } as never;
    expect(() => guard.canActivate(context)).toThrow();
  });

  it('uses permissions metadata key', () => {
    expect(PERMISSIONS_KEY).toBe('permissions');
  });
});
