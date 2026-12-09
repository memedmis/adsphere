import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const PERMISSIONS_KEY = 'permissions';

export type Permission =
  | 'dashboard:read'
  | 'analytics:read'
  | 'analytics:write'
  | 'integrations:write'
  | 'ops:read'
  | 'ops:write'
  | 'security:read'
  | 'backup:write'
  | 'admin:write';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: [
    'dashboard:read',
    'analytics:read',
    'analytics:write',
    'integrations:write',
    'ops:read',
    'ops:write',
    'security:read',
    'backup:write',
    'admin:write',
  ],
  AGENCY: [
    'dashboard:read',
    'analytics:read',
    'analytics:write',
    'integrations:write',
    'ops:read',
    'security:read',
  ],
  CLIENT: [
    'dashboard:read',
    'analytics:read',
    'analytics:write',
    'integrations:write',
    'ops:read',
    'security:read',
  ],
  VIEWER: ['dashboard:read', 'analytics:read'],
};

export const RequirePermission = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export function roleHasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
