import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class GoogleAdsCampaignRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsertCampaign(data: {
    connectedAccountId: string;
    campaignId: string;
    name: string;
    status: string;
    budget?: number;
    budgetType?: string;
    startDate?: string;
    endDate?: string;
    advertisingChannel?: string;
    impressions: bigint;
    clicks: bigint;
    costMicros: bigint;
    conversions: number;
    conversionValue: number;
    ctr: number;
    averageCpc: number;
  }) {
    return this.prisma.googleAdsCampaign.upsert({
      where: {
        connectedAccountId_campaignId: {
          connectedAccountId: data.connectedAccountId,
          campaignId: data.campaignId,
        },
      },
      create: data,
      update: { ...data, syncedAt: new Date() },
    });
  }

  async findByAccount(
    connectedAccountId: string,
    page = 1,
    pageSize = 25,
    status?: string,
    search?: string,
  ) {
    const where = {
      connectedAccountId,
      ...(status ? { status } : {}),
      ...(search ? { name: { contains: search } } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.googleAdsCampaign.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { costMicros: 'desc' },
      }),
      this.prisma.googleAdsCampaign.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async getDashboardMetrics(connectedAccountId: string) {
    const campaigns = await this.prisma.googleAdsCampaign.findMany({
      where: { connectedAccountId },
    });

    const totalSpend = campaigns.reduce((sum, c) => sum + Number(c.costMicros) / 1_000_000, 0);
    const totalClicks = campaigns.reduce((sum, c) => sum + Number(c.clicks), 0);
    const totalImpressions = campaigns.reduce((sum, c) => sum + Number(c.impressions), 0);
    const conversions = campaigns.reduce((sum, c) => sum + c.conversions, 0);
    const conversionValue = campaigns.reduce((sum, c) => sum + c.conversionValue, 0);
    const activeCampaigns = campaigns.filter((c) => c.status === 'ENABLED').length;
    const pausedCampaigns = campaigns.filter((c) => c.status === 'PAUSED').length;

    return {
      totalSpend,
      totalClicks,
      totalImpressions,
      ctr: totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0,
      cpc: totalClicks > 0 ? totalSpend / totalClicks : 0,
      cpm: totalImpressions > 0 ? (totalSpend / totalImpressions) * 1000 : 0,
      conversions,
      costPerConversion: conversions > 0 ? totalSpend / conversions : 0,
      roas: totalSpend > 0 ? conversionValue / totalSpend : undefined,
      revenue: conversionValue > 0 ? conversionValue : undefined,
      activeCampaigns,
      pausedCampaigns,
      rejectedAds: 0,
    };
  }
}
