import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { IntegrationProvider, AuditAction } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ConnectedAccountRepository } from '@/modules/integrations/repositories/connected-account.repository';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { AuditLogRepository } from '@/modules/auth/repositories/audit-log.repository';
import { SearchConsoleApiService } from './services/search-console-api.service';
import { throwGoogleApiBadRequest } from '@/infrastructure/google/google-api-error.util';

@Injectable()
export class SearchConsoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connectedAccountRepository: ConnectedAccountRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly searchConsoleApiService: SearchConsoleApiService,
  ) {}

  async listSites(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const oauth = await this.connectedAccountRepository.findGoogleOAuthCredentials(organizationId);
    if (!oauth) throw new BadRequestException('Connect Google OAuth first');

    const tokens = this.connectedAccountRepository.getDecryptedTokens(oauth);
    if (!tokens.refreshToken) {
      throw new BadRequestException(
        'Google refresh token eksik. Entegrasyonlar sayfasından "Yeniden Bağla" ile Google hesabını tekrar bağlayın.',
      );
    }

    try {
      return await this.searchConsoleApiService.listSites(oauth);
    } catch (error) {
      throwGoogleApiBadRequest(error, 'Search Console siteleri alınamadı');
    }
  }

  async connectSite(organizationId: string, siteUrl: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const oauth = await this.connectedAccountRepository.findGoogleOAuthCredentials(organizationId);
    if (!oauth) throw new BadRequestException('Connect Google OAuth first');

    const tokens = this.connectedAccountRepository.getDecryptedTokens(oauth);
    const account = await this.connectedAccountRepository.upsert({
      organizationId,
      provider: IntegrationProvider.SEARCH_CONSOLE,
      externalAccountId: siteUrl,
      accountName: siteUrl,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      metadata: { type: 'search_console_site', siteUrl },
    });

    await this.auditLogRepository.create({
      userId: userId === 'system' ? undefined : userId,
      organizationId,
      action: AuditAction.SEARCH_CONSOLE_CONNECT,
      resource: 'search_console',
      resourceId: account.id,
    });

    await this.syncAccount(account.id, userId);
    const { accessToken, refreshToken, ...safe } = account;
    return safe;
  }

  async syncAccount(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Connected account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    const metadata = account.metadata as { siteUrl?: string } | null;
    const siteUrl = metadata?.siteUrl || account.externalAccountId!;
    const startedAt = new Date();
    const syncLog = await this.prisma.syncLog.create({
      data: {
        connectedAccountId,
        organizationId: account.organizationId,
        provider: account.provider,
        status: 'running',
        startedAt,
      },
    });

    try {
      const queries = await this.searchConsoleApiService.fetchQueries(account, siteUrl);
      for (const query of queries) {
        await this.prisma.searchConsoleQuery.upsert({
          where: {
            connectedAccountId_date_query: {
              connectedAccountId,
              date: query.date,
              query: query.query,
            },
          },
          create: { connectedAccountId, ...query },
          update: query,
        });
      }

      await this.connectedAccountRepository.updateSyncStatus(connectedAccountId);
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: 'completed',
          recordsProcessed: queries.length,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
        },
      });

      return { queries: queries.length };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Search Console sync failed';
      await this.connectedAccountRepository.updateSyncStatus(connectedAccountId, message);
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: 'error',
          errorMessage: message,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
        },
      });
      throw error;
    }
  }

  async getQueries(connectedAccountId: string, userId: string, page = 1, pageSize = 25) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    const [items, total] = await Promise.all([
      this.prisma.searchConsoleQuery.findMany({
        where: { connectedAccountId },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { clicks: 'desc' },
      }),
      this.prisma.searchConsoleQuery.count({ where: { connectedAccountId } }),
    ]);

    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async getSummary(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    const queries = await this.prisma.searchConsoleQuery.findMany({
      where: { connectedAccountId },
    });

    return queries.reduce(
      (acc, row) => ({
        clicks: acc.clicks + row.clicks,
        impressions: acc.impressions + row.impressions,
        avgCtr: acc.avgCtr + row.ctr,
        avgPosition: acc.avgPosition + row.position,
        count: acc.count + 1,
      }),
      { clicks: 0, impressions: 0, avgCtr: 0, avgPosition: 0, count: 0 },
    );
  }
}
