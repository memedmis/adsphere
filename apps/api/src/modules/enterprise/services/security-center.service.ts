import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

@Injectable()
export class SecurityCenterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async getOverview(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const memberUserIds = (
      await this.prisma.organizationMember.findMany({
        where: { organizationId },
        select: { userId: true },
      })
    ).map((m) => m.userId);

    const [activeSessions, failedLogins, expiredTokens, auditEvents] = await Promise.all([
      this.prisma.refreshToken.count({
        where: {
          userId: { in: memberUserIds },
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
      this.prisma.failedLoginAttempt.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.refreshToken.count({
        where: { userId: { in: memberUserIds }, expiresAt: { lt: new Date() } },
      }),
      this.prisma.auditLog.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    const ips = [...new Set(auditEvents.map((e) => e.ipAddress).filter(Boolean))];
    const countries = [...new Set(auditEvents.map((e) => e.country).filter(Boolean))];
    const browsers = [...new Set(auditEvents.map((e) => e.userAgent?.slice(0, 40)).filter(Boolean))];

    return {
      activeSessions,
      failedLogins: failedLogins.length,
      expiredTokens,
      blockedRequests: 0,
      rateLimitEvents: 0,
      ips,
      countries,
      browsers,
      recentFailedLogins: failedLogins.slice(0, 20),
    };
  }
}
