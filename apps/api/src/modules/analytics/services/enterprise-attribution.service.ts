import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

@Injectable()
export class EnterpriseAttributionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async overview(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const [visitors, sessions, leads, quotes, payments, revenue, snapshots, conversions] = await Promise.all([
      this.prisma.visitor.count({ where: { organizationId } }),
      this.prisma.session.count({ where: { organizationId } }),
      this.prisma.person.count({ where: { organizationId } }),
      this.prisma.quote.count({ where: { organizationId } }),
      this.prisma.payment.count({ where: { organizationId, status: 'COMPLETED' } }),
      this.prisma.payment.aggregate({
        where: { organizationId, status: 'COMPLETED' },
        _sum: { amount: true },
      }),
      this.prisma.attributionSnapshot.aggregate({ where: { organizationId }, _avg: { confidence: true } }),
      this.prisma.offlineConversion.groupBy({
        by: ['status'],
        where: { organizationId },
        _count: { _all: true },
      }),
    ]);
    const uploaded = conversions.find((row) => row.status === 'UPLOADED')?._count._all ?? 0;
    const totalConversions = conversions.reduce((sum, row) => sum + row._count._all, 0);
    return {
      source: 'timeline_person_projection',
      visitors,
      sessions,
      leads,
      quotes,
      payments,
      revenue: revenue._sum.amount ?? 0,
      conversionRate: visitors ? payments / visitors : 0,
      averageConfidence: snapshots._avg.confidence ?? 0,
      offlineConversionSuccess: totalConversions ? uploaded / totalConversions : 0,
    };
  }
}
