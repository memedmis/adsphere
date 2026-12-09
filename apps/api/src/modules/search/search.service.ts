import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async search(organizationId: string, userId: string, query: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const accounts = await this.prisma.connectedAccount.findMany({
      where: { organizationId, status: 'ACTIVE' },
      select: { id: true, provider: true, accountName: true },
    });

    const accountIds = accounts.map((a) => a.id);
    if (!accountIds.length || !query.trim()) {
      return { campaigns: [], keywords: [], queries: [], metaCampaigns: [] };
    }

    const term = query.trim();

    const [campaigns, keywords, queries, metaCampaigns] = await Promise.all([
      this.prisma.googleAdsCampaign.findMany({
        where: {
          connectedAccountId: { in: accountIds },
          name: { contains: term },
        },
        take: 20,
        orderBy: { costMicros: 'desc' },
      }),
      this.prisma.googleAdsKeyword.findMany({
        where: {
          connectedAccountId: { in: accountIds },
          text: { contains: term },
        },
        take: 20,
        orderBy: { clicks: 'desc' },
      }),
      this.prisma.searchConsoleQuery.findMany({
        where: {
          connectedAccountId: { in: accountIds },
          query: { contains: term },
        },
        take: 20,
        orderBy: { clicks: 'desc' },
      }),
      this.prisma.metaCampaignInsight.findMany({
        where: {
          connectedAccountId: { in: accountIds },
          campaignName: { contains: term },
        },
        take: 20,
        orderBy: { spend: 'desc' },
      }),
    ]);

    return {
      campaigns: campaigns.map((c) => ({
        id: c.id,
        type: 'campaign',
        name: c.name,
        status: c.status,
        spend: Number(c.costMicros) / 1_000_000,
        connectedAccountId: c.connectedAccountId,
      })),
      keywords: keywords.map((k) => ({
        id: k.id,
        type: 'keyword',
        text: k.text,
        clicks: Number(k.clicks),
        connectedAccountId: k.connectedAccountId,
      })),
      queries: queries.map((q) => ({
        id: q.id,
        type: 'search_query',
        query: q.query,
        clicks: q.clicks,
        connectedAccountId: q.connectedAccountId,
      })),
      metaCampaigns: metaCampaigns.map((m) => ({
        id: m.id,
        type: 'meta_campaign',
        name: m.campaignName,
        spend: m.spend,
        connectedAccountId: m.connectedAccountId,
      })),
    };
  }
}
