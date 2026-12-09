import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ConnectedAccount, IntegrationProvider, ConnectionStatus } from '@prisma/client';
import { EncryptionService } from '@/infrastructure/encryption/encryption.service';

@Injectable()
export class ConnectedAccountRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  async findByOrganizationAndProvider(organizationId: string, provider: IntegrationProvider) {
    return this.prisma.connectedAccount.findMany({
      where: { organizationId, provider },
    });
  }

  async findGoogleOAuthCredentials(organizationId: string) {
    const accounts = await this.prisma.connectedAccount.findMany({
      where: {
        organizationId,
        provider: IntegrationProvider.GOOGLE_ADS,
        status: ConnectionStatus.ACTIVE,
      },
      orderBy: { createdAt: 'desc' },
    });

    return (
      accounts.find((account) => {
        const metadata = account.metadata as { type?: string } | null;
        return metadata?.type === 'oauth_credentials';
      }) ?? null
    );
  }

  async findById(id: string) {
    return this.prisma.connectedAccount.findUnique({ where: { id } });
  }

  async upsert(data: {
    organizationId: string;
    provider: IntegrationProvider;
    externalAccountId: string;
    accountName?: string;
    accessToken: string;
    refreshToken?: string;
    tokenExpiresAt?: Date;
    metadata?: Record<string, unknown>;
  }): Promise<ConnectedAccount> {
    const encryptedAccess = this.encryption.encrypt(data.accessToken);
    const encryptedRefresh = data.refreshToken
      ? this.encryption.encrypt(data.refreshToken)
      : undefined;

    return this.prisma.connectedAccount.upsert({
      where: {
        organizationId_provider_externalAccountId: {
          organizationId: data.organizationId,
          provider: data.provider,
          externalAccountId: data.externalAccountId,
        },
      },
      create: {
        organizationId: data.organizationId,
        provider: data.provider,
        externalAccountId: data.externalAccountId,
        accountName: data.accountName,
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh,
        tokenExpiresAt: data.tokenExpiresAt,
        metadata: data.metadata as object,
        status: ConnectionStatus.ACTIVE,
      },
      update: {
        accountName: data.accountName,
        accessToken: encryptedAccess,
        ...(encryptedRefresh ? { refreshToken: encryptedRefresh } : {}),
        tokenExpiresAt: data.tokenExpiresAt,
        metadata: data.metadata as object,
        status: ConnectionStatus.ACTIVE,
        lastSyncError: null,
      },
    });
  }

  getDecryptedTokens(account: ConnectedAccount): {
    accessToken: string;
    refreshToken?: string;
  } {
    return {
      accessToken: this.encryption.decrypt(account.accessToken),
      refreshToken: account.refreshToken
        ? this.encryption.decrypt(account.refreshToken)
        : undefined,
    };
  }

  async updateSyncStatus(id: string, error?: string) {
    return this.prisma.connectedAccount.update({
      where: { id },
      data: {
        lastSyncAt: new Date(),
        lastSyncError: error || null,
        status: error ? ConnectionStatus.ERROR : ConnectionStatus.ACTIVE,
      },
    });
  }
}
