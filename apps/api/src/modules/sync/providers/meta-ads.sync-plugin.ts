import { Injectable } from '@nestjs/common';
import { ConnectedAccount, IntegrationProvider } from '@prisma/client';
import { MetaAdsService } from '@/modules/meta-ads/meta-ads.service';
import { IntegrationSyncPlugin, SyncContext, SyncResult } from './sync-provider.interface';

@Injectable()
export class MetaAdsSyncPlugin implements IntegrationSyncPlugin {
  readonly provider = IntegrationProvider.META_ADS;

  constructor(private readonly metaAdsService: MetaAdsService) {}

  supports(account: ConnectedAccount): boolean {
    return account.provider === IntegrationProvider.META_ADS;
  }

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const metadata = await this.metaAdsService.syncAccount(ctx.connectedAccountId, ctx.userId);
    return { metadata: metadata as Record<string, unknown> };
  }
}
