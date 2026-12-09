import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { AuditAction } from '@prisma/client';

function parseOs(userAgent?: string): string | undefined {
  if (!userAgent) return undefined;
  if (/Windows/i.test(userAgent)) return 'Windows';
  if (/Mac OS/i.test(userAgent)) return 'macOS';
  if (/Android/i.test(userAgent)) return 'Android';
  if (/iPhone|iPad/i.test(userAgent)) return 'iOS';
  if (/Linux/i.test(userAgent)) return 'Linux';
  return 'Other';
}

@Injectable()
export class AuditLogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    userId?: string;
    organizationId?: string;
    action: AuditAction;
    resource?: string;
    resourceId?: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
    oldValue?: Record<string, unknown>;
    newValue?: Record<string, unknown>;
    country?: string;
  }) {
    return this.prisma.auditLog.create({
      data: {
        userId: data.userId,
        organizationId: data.organizationId,
        action: data.action,
        resource: data.resource,
        resourceId: data.resourceId,
        metadata: data.metadata as object,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        oldValue: data.oldValue as object,
        newValue: data.newValue as object,
        os: parseOs(data.userAgent),
        country: data.country,
      },
    });
  }
}
