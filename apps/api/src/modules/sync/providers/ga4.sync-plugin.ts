import { Injectable } from '@nestjs/common';
import { ConnectedAccount, IntegrationProvider } from '@prisma/client';
import { Ga4Service } from '@/modules/ga4/ga4.service';
import { IntegrationSyncPlugin, SyncContext, SyncResult } from './sync-provider.interface';

@Injectable()
export class Ga4SyncPlugin implements IntegrationSyncPlugin {
  readonly provider = IntegrationProvider.GA4;

  constructor(private readonly ga4Service: Ga4Service) {}

  supports(account: ConnectedAccount): boolean {
    return account.provider === IntegrationProvider.GA4;
  }

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const metadata = await this.ga4Service.syncAccount(ctx.connectedAccountId, ctx.userId);
    return { metadata: metadata as Record<string, unknown> };
  }
}
