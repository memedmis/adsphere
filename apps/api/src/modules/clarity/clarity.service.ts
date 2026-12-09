import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationProvider, AuditAction } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ConnectedAccountRepository } from '@/modules/integrations/repositories/connected-account.repository';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { AuditLogRepository } from '@/modules/auth/repositories/audit-log.repository';
import { ClarityApiService } from './services/clarity-api.service';

@Injectable()
export class ClarityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connectedAccountRepository: ConnectedAccountRepository,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly clarityApiService: ClarityApiService,
    private readonly configService: ConfigService,
  ) {}

  async getEnvSetup(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const apiToken = this.configService.get<string>('CLARITY_API_TOKEN');
    const projectId = this.configService.get<string>('CLARITY_PROJECT_ID');
    const projectName = this.configService.get<string>('CLARITY_PROJECT_NAME') || 'Clarity';
    const accounts = await this.connectedAccountRepository.findByOrganizationAndProvider(
      organizationId,
      IntegrationProvider.CLARITY,
    );

    return {
      envConfigured: Boolean(apiToken && projectId),
      envMissing: [
        !apiToken ? 'CLARITY_API_TOKEN' : null,
        !projectId ? 'CLARITY_PROJECT_ID' : null,
      ].filter(Boolean) as string[],
      projectId: projectId || undefined,
      projectName,
      connected: accounts.length > 0,
      connectedAccounts: accounts.map(({ accessToken, refreshToken, ...rest }) => rest),
    };
  }

  async connectFromEnv(organizationId: string, userId: string) {
    const apiToken = this.configService.get<string>('CLARITY_API_TOKEN');
    const projectId = this.configService.get<string>('CLARITY_PROJECT_ID');
    const projectName = this.configService.get<string>('CLARITY_PROJECT_NAME') || 'Clarity';

    if (!apiToken || !projectId) {
      throw new BadRequestException(
        'apps/api/.env dosyasında CLARITY_API_TOKEN ve CLARITY_PROJECT_ID ayarlanmalı. ' +
          'Clarity panelinden Proje ID\'yi alıp .env\'e ekleyin, API\'yi yeniden başlatın.',
      );
    }

    return this.connectProject(organizationId, projectId, apiToken, projectName, userId);
  }

  async connectProject(
    organizationId: string,
    projectId: string,
    apiToken: string,
    projectName: string,
    userId: string,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const account = await this.connectedAccountRepository.upsert({
      organizationId,
      provider: IntegrationProvider.CLARITY,
      externalAccountId: projectId,
      accountName: projectName,
      accessToken: apiToken,
      metadata: { type: 'clarity_project', projectId, projectName },
    });

    await this.auditLogRepository.create({
      userId: userId === 'system' ? undefined : userId,
      organizationId,
      action: AuditAction.CLARITY_CONNECT,
      resource: 'clarity',
      resourceId: account.id,
    });

    const { accessToken, refreshToken, ...safe } = account;

    try {
      await this.syncAccount(account.id, userId);
      return { ...safe, synced: true };
    } catch (error) {
      return {
        ...safe,
        synced: false,
        syncWarning: this.extractErrorMessage(error),
      };
    }
  }

  private extractErrorMessage(error: unknown): string {
    if (error instanceof BadRequestException) {
      const response = error.getResponse();
      if (typeof response === 'string') return response;
      if (typeof response === 'object' && response && 'message' in response) {
        const message = (response as { message?: string | string[] }).message;
        if (Array.isArray(message)) return message.join(', ');
        if (typeof message === 'string') return message;
      }
    }
    return error instanceof Error ? error.message : 'Clarity sync failed';
  }

  async syncAccount(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Connected account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    const metadata = account.metadata as { projectId?: string } | null;
    const projectId = metadata?.projectId || account.externalAccountId!;
    const tokens = this.connectedAccountRepository.getDecryptedTokens(account);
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
      const metrics = await this.clarityApiService.fetchDailyMetrics(projectId, tokens.accessToken);
      for (const metric of metrics) {
        await this.prisma.clarityDailyMetric.upsert({
          where: {
            connectedAccountId_date: { connectedAccountId, date: metric.date },
          },
          create: { connectedAccountId, ...metric },
          update: { ...metric, syncedAt: new Date() },
        });
      }

      await this.connectedAccountRepository.updateSyncStatus(connectedAccountId);
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: 'completed',
          recordsProcessed: metrics.length,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt.getTime(),
        },
      });

      return { metrics: metrics.length };
    } catch (error) {
      const message = this.extractErrorMessage(error);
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

  async getMetrics(connectedAccountId: string, userId: string) {
    const account = await this.connectedAccountRepository.findById(connectedAccountId);
    if (!account) throw new NotFoundException('Account not found');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    return this.prisma.clarityDailyMetric.findMany({
      where: { connectedAccountId },
      orderBy: { date: 'asc' },
    });
  }
}
