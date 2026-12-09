import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class MonitorSiteRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByOrganization(organizationId: string) {
    return this.prisma.monitorSite.findMany({
      where: { organizationId },
      include: {
        landingPages: { orderBy: { lastCheckedAt: 'desc' } },
        _count: { select: { alerts: { where: { isActive: true } }, healthChecks: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  findById(id: string) {
    return this.prisma.monitorSite.findUnique({
      where: { id },
      include: {
        landingPages: { orderBy: { url: 'asc' } },
        connectedAccount: { select: { id: true, accountName: true, externalAccountId: true } },
        healthChecks: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { screenshots: { take: 1, select: { id: true, path: true } } },
        },
        alerts: { where: { isActive: true }, orderBy: { createdAt: 'desc' } },
      },
    });
  }

  create(data: { organizationId: string; name: string; url: string }) {
    return this.prisma.monitorSite.create({ data });
  }

  update(id: string, data: Parameters<typeof this.prisma.monitorSite.update>[0]['data']) {
    return this.prisma.monitorSite.update({ where: { id }, data });
  }

  delete(id: string) {
    return this.prisma.monitorSite.delete({ where: { id } });
  }

  findActiveSites() {
    return this.prisma.monitorSite.findMany({
      where: { monitoringActive: true },
      select: { id: true, organizationId: true },
    });
  }
}
