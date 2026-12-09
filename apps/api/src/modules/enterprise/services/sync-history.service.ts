import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

@Injectable()
export class SyncHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async list(
    organizationId: string,
    userId: string,
    page = 1,
    pageSize = 25,
    cursor?: string,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const accountIds = (
      await this.prisma.connectedAccount.findMany({
        where: { organizationId },
        select: { id: true },
      })
    ).map((a) => a.id);

    const where = {
      OR: [
        ...(accountIds.length ? [{ connectedAccountId: { in: accountIds } }] : []),
        { organizationId, connectedAccountId: null },
      ],
      ...(cursor ? { id: { lt: cursor } } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.syncLog.findMany({
        where,
        include: {
          connectedAccount: { select: { provider: true, accountName: true } },
        },
        orderBy: { startedAt: 'desc' },
        take: pageSize + 1,
      }),
      this.prisma.syncLog.count({ where }),
    ]);

    const hasMore = items.length > pageSize;
    const pageItems = hasMore ? items.slice(0, pageSize) : items;

    return {
      items: pageItems.map((log) => ({
        id: log.id,
        platform: log.provider || log.connectedAccount?.provider || 'UNKNOWN',
        accountName: log.connectedAccount?.accountName ?? log.provider ?? 'Organization sync',
        startedAt: log.startedAt,
        completedAt: log.completedAt,
        durationMs:
          log.durationMs ||
          (log.completedAt ? log.completedAt.getTime() - log.startedAt.getTime() : null),
        status: log.status,
        success: log.status === 'completed',
        recordsProcessed: log.recordsProcessed,
        error: log.errorMessage,
        retryCount: log.retryCount,
      })),
      nextCursor: hasMore ? pageItems[pageItems.length - 1]?.id : null,
      total,
      page,
    };
  }

  async detail(syncLogId: string, organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const log = await this.prisma.syncLog.findUnique({
      where: { id: syncLogId },
      include: { connectedAccount: true },
    });

    if (!log) {
      throw new NotFoundException('Sync kaydı bulunamadı');
    }

    const belongsToOrg =
      log.organizationId === organizationId ||
      log.connectedAccount?.organizationId === organizationId;

    if (!belongsToOrg) {
      throw new NotFoundException('Sync kaydı bulunamadı');
    }

    return log;
  }
}
