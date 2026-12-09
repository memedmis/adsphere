import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google } from 'googleapis';
import { ConnectedAccount } from '@prisma/client';
import { ConnectedAccountRepository } from '@/modules/integrations/repositories/connected-account.repository';

@Injectable()
export class GoogleOAuthClientService {
  private readonly logger = new Logger(GoogleOAuthClientService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly connectedAccountRepository: ConnectedAccountRepository,
  ) {}

  createOAuthClient(account: ConnectedAccount): InstanceType<typeof google.auth.OAuth2> {
    const tokens = this.connectedAccountRepository.getDecryptedTokens(account);
    const client = new google.auth.OAuth2(
      this.configService.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      this.configService.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
    );
    client.setCredentials({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
    });
    return client;
  }

  async getAuthenticatedClient(account: ConnectedAccount): Promise<InstanceType<typeof google.auth.OAuth2>> {
    const client = this.createOAuthClient(account);
    try {
      await client.getAccessToken();
    } catch (error) {
      this.logger.error(
        `Google token refresh failed for account ${account.id}`,
        error instanceof Error ? error.message : error,
      );
      throw error;
    }
    return client;
  }
}
