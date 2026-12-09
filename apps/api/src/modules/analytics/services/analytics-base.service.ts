import { Injectable } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';

export interface AnalyticsFilters {
  startDate?: string;
  endDate?: string;
  country?: string;
  campaign?: string;
  device?: string;
  connectedAccountId?: string;
  search?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

@Injectable()
export class AnalyticsBaseService {
  @Inject(EnterpriseCacheService)
  private readonly cacheService!: EnterpriseCacheService;

  constructor(
    protected readonly prisma: PrismaService,
    protected readonly organizationAccess: OrganizationAccessService,
  ) {}

  protected async withReportCache<T>(
    namespace: string,
    organizationId: string,
    filters: AnalyticsFilters,
    factory: () => Promise<T>,
  ): Promise<T> {
    const suffix = JSON.stringify(filters);
    return this.cacheService.getOrSet(namespace, organizationId, factory, undefined, suffix);
  }

  async verifyAndGetAccountIds(
    organizationId: string,
    userId: string,
    provider?: import('@prisma/client').IntegrationProvider,
    connectedAccountId?: string,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    if (connectedAccountId) return [connectedAccountId];

    const accounts = await this.prisma.connectedAccount.findMany({
      where: {
        organizationId,
        status: 'ACTIVE',
        ...(provider ? { provider } : {}),
      },
      select: { id: true },
    });
    return accounts.map((a) => a.id);
  }

  buildDateFilter(filters: AnalyticsFilters): Prisma.StringFilter | undefined {
    if (!filters.startDate && !filters.endDate) return undefined;
    const filter: Prisma.StringFilter = {};
    if (filters.startDate) filter.gte = filters.startDate;
    if (filters.endDate) filter.lte = filters.endDate;
    return filter;
  }
}
