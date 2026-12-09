import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { PERMISSIONS_KEY, Permission, roleHasPermission } from './permissions';
import { RequestUser } from '@/common/decorators/current-user.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as RequestUser;
    if (!user?.role) throw new ForbiddenException('Access denied');

    const allowed = required.some((perm) => roleHasPermission(user.role as UserRole, perm));
    if (!allowed) throw new ForbiddenException('Insufficient permissions');
    return true;
  }
}
