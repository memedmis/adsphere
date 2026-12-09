import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

/**
 * Enterprise Drill-Down: KPI -> Campaign -> Keyword/Search Term -> Person ->
 * Lead/Quote/Payment -> Offline Conversion -> Provider Response.
 *
 * (AdGroup is intentionally not a separate level here: MarketingEvent only
 * carries UTM-level attribution today, not raw Google Ads ad_group_id — the
 * campaign/keyword breakdown below already answers "which spend produced
 * which revenue", and Google Ads-native ad group/search-term reporting is
 * covered separately by `KeywordsExplorerService` / `UtmExplorerService`.)
 */
@Injectable()
export class EnterpriseDrilldownService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async campaigns(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const rows = await this.prisma.marketingEvent.groupBy({
      by: ['utmCampaign'],
      where: { organizationId, utmCampaign: { not: null } },
      _count: { _all: true },
    });
    const campaigns = await Promise.all(
      rows.map(async (row) => {
        const personIds = await this.distinctPersonIds(organizationId, { utmCampaign: row.utmCampaign! });
        const revenue = await this.revenueForPersons(organizationId, personIds);
        return {
          campaign: row.utmCampaign,
          touchpoints: row._count._all,
          persons: personIds.length,
          revenue,
        };
      }),
    );
    return campaigns.sort((a, b) => b.revenue - a.revenue);
  }

  async keywords(organizationId: string, userId: string, campaign: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const rows = await this.prisma.marketingEvent.groupBy({
      by: ['utmTerm'],
      where: { organizationId, utmCampaign: campaign },
      _count: { _all: true },
    });
    const keywords = await Promise.all(
      rows.map(async (row) => {
        const keyword = row.utmTerm ?? '(not set)';
        const personIds = await this.distinctPersonIds(organizationId, { utmCampaign: campaign, utmTerm: row.utmTerm });
        const revenue = await this.revenueForPersons(organizationId, personIds);
        return { keyword, touchpoints: row._count._all, persons: personIds.length, revenue };
      }),
    );
    return keywords.sort((a, b) => b.revenue - a.revenue);
  }

  async persons(organizationId: string, userId: string, campaign: string, keyword: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const utmTerm = keyword === '(not set)' ? null : keyword;
    const personIds = await this.distinctPersonIds(organizationId, { utmCampaign: campaign, utmTerm });
    if (!personIds.length) return [];

    const persons = await this.prisma.person.findMany({
      where: { id: { in: personIds }, organizationId },
      select: {
        id: true,
        primaryEmail: true,
        primaryPhone: true,
        _count: { select: { quotes: true, payments: true, offlineConversions: true } },
      },
      take: 200,
    });
    const revenues = await this.prisma.payment.groupBy({
      by: ['personId'],
      where: { organizationId, personId: { in: personIds }, status: 'COMPLETED' },
      _sum: { amount: true },
    });
    const revenueByPerson = new Map(revenues.map((r) => [r.personId, r._sum.amount ?? 0]));

    return persons.map((p) => ({
      personId: p.id,
      email: p.primaryEmail,
      phone: p.primaryPhone,
      quotes: p._count.quotes,
      payments: p._count.payments,
      offlineConversions: p._count.offlineConversions,
      revenue: revenueByPerson.get(p.id) ?? 0,
    }));
  }

  async personDetail(organizationId: string, userId: string, personId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const [person, touchpoints, quotes, payments, offlineConversions, snapshots] = await Promise.all([
      this.prisma.person.findFirst({ where: { id: personId, organizationId } }),
      this.prisma.touchpoint.findMany({
        where: { organizationId, personId },
        orderBy: { occurredAt: 'asc' },
        take: 100,
      }),
      this.prisma.quote.findMany({ where: { organizationId, personId }, take: 50, orderBy: { createdAt: 'desc' } }),
      this.prisma.payment.findMany({ where: { organizationId, personId }, take: 50, orderBy: { createdAt: 'desc' } }),
      this.prisma.offlineConversion.findMany({
        where: { organizationId, personId },
        include: { deliveries: { orderBy: { createdAt: 'desc' }, take: 10 } },
        take: 50,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.attributionSnapshot.findMany({ where: { organizationId, personId }, take: 50, orderBy: { createdAt: 'desc' } }),
    ]);

    return { person, touchpoints, quotes, payments, offlineConversions, snapshots };
  }

  private async distinctPersonIds(
    organizationId: string,
    match: { utmCampaign?: string | null; utmTerm?: string | null },
  ): Promise<string[]> {
    const rows = await this.prisma.marketingEvent.findMany({
      where: {
        organizationId,
        personId: { not: null },
        ...(match.utmCampaign !== undefined ? { utmCampaign: match.utmCampaign } : {}),
        ...(match.utmTerm !== undefined ? { utmTerm: match.utmTerm } : {}),
      },
      select: { personId: true },
      distinct: ['personId'],
      take: 2000,
    });
    return rows.map((r) => r.personId!).filter(Boolean);
  }

  private async revenueForPersons(organizationId: string, personIds: string[]): Promise<number> {
    if (!personIds.length) return 0;
    const agg = await this.prisma.payment.aggregate({
      where: { organizationId, personId: { in: personIds }, status: 'COMPLETED' },
      _sum: { amount: true },
    });
    return agg._sum.amount ?? 0;
  }
}
