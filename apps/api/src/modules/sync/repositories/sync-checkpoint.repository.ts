import { Injectable } from '@nestjs/common';
import { IntegrationProvider, Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class SyncCheckpointRepository {
  constructor(private readonly prisma: PrismaService) {}

  get(organizationId: string, provider: IntegrationProvider, scopeKey = 'default') {
    return this.prisma.syncCheckpoint.findUnique({
      where: {
        organizationId_provider_scopeKey: { organizationId, provider, scopeKey },
      },
    });
  }

  upsert(
    organizationId: string,
    provider: IntegrationProvider,
    scopeKey: string,
    cursor: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    return this.prisma.syncCheckpoint.upsert({
      where: {
        organizationId_provider_scopeKey: { organizationId, provider, scopeKey },
      },
      create: {
        organizationId,
        provider,
        scopeKey,
        cursor,
        metadata,
      },
      update: {
        cursor,
        metadata,
      },
    });
  }
}
