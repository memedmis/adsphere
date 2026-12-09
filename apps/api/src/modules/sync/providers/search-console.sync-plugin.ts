import { Injectable } from '@nestjs/common';
import { ConnectedAccount, IntegrationProvider } from '@prisma/client';
import { SearchConsoleService } from '@/modules/search-console/search-console.service';
import { IntegrationSyncPlugin, SyncContext, SyncResult } from './sync-provider.interface';

@Injectable()
export class SearchConsoleSyncPlugin implements IntegrationSyncPlugin {
  readonly provider = IntegrationProvider.SEARCH_CONSOLE;

  constructor(private readonly searchConsoleService: SearchConsoleService) {}

  supports(account: ConnectedAccount): boolean {
    return account.provider === IntegrationProvider.SEARCH_CONSOLE;
  }

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const metadata = await this.searchConsoleService.syncAccount(ctx.connectedAccountId, ctx.userId);
    return { metadata: metadata as Record<string, unknown> };
  }
}
