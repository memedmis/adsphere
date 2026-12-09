import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';
import { SyncCheckpointRepository } from '../repositories/sync-checkpoint.repository';
import {
  buildOrgSyncLogComplete,
  buildOrgSyncLogError,
  buildOrgSyncLogStart,
} from '../sync-log.helper';
import { OrganizationSyncPlugin } from './sync-provider.interface';

@Injectable()
export class OrganizationSyncRunnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checkpointRepository: SyncCheckpointRepository,
    private readonly cacheService: EnterpriseCacheService,
  ) {}

  async run(
    organizationId: string,
    plugin: OrganizationSyncPlugin,
    userId: string,
    scopeKey = 'default',
  ) {
    const startedAt = new Date();
    const syncLog = await this.prisma.syncLog.create({
      data: buildOrgSyncLogStart(organizationId, plugin.source),
    });

    try {
      const result = await plugin.syncOrganization({ organizationId, userId });

      if (result.checkpoint) {
        await this.checkpointRepository.upsert(
          organizationId,
          plugin.source,
          scopeKey,
          result.checkpoint,
          result.metadata as Prisma.InputJsonValue | undefined,
        );
      }

      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          ...buildOrgSyncLogComplete(result.recordsProcessed ?? 0, startedAt),
          metadata: result.metadata as Prisma.InputJsonValue | undefined,
        },
      });

      if ((result.recordsProcessed ?? 0) > 0) {
        await this.cacheService.invalidateOrganization(organizationId);
      }

      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Organization sync failed';
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: buildOrgSyncLogError(message, startedAt),
      });
      throw error;
    }
  }
}
