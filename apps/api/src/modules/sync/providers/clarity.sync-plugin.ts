import { Injectable } from '@nestjs/common';
import { ConnectedAccount, IntegrationProvider } from '@prisma/client';
import { ClarityService } from '@/modules/clarity/clarity.service';
import { IntegrationSyncPlugin, SyncContext, SyncResult } from './sync-provider.interface';

@Injectable()
export class ClaritySyncPlugin implements IntegrationSyncPlugin {
  readonly provider = IntegrationProvider.CLARITY;

  constructor(private readonly clarityService: ClarityService) {}

  supports(account: ConnectedAccount): boolean {
    return account.provider === IntegrationProvider.CLARITY;
  }

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const metadata = await this.clarityService.syncAccount(ctx.connectedAccountId, ctx.userId);
    return { metadata: metadata as Record<string, unknown> };
  }
}
