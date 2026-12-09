import { Injectable } from '@nestjs/common';
import { ConnectedAccount, IntegrationProvider } from '@prisma/client';
import { GoogleAdsService } from '@/modules/google-ads/google-ads.service';
import { IntegrationSyncPlugin, SyncContext, SyncResult } from './sync-provider.interface';

@Injectable()
export class GoogleAdsSyncPlugin implements IntegrationSyncPlugin {
  readonly provider = IntegrationProvider.GOOGLE_ADS;

  constructor(private readonly googleAdsService: GoogleAdsService) {}

  supports(account: ConnectedAccount): boolean {
    if (account.provider !== IntegrationProvider.GOOGLE_ADS) return false;
    const metadata = account.metadata as { type?: string } | null;
    return metadata?.type === 'ads_account';
  }

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const metadata = await this.googleAdsService.syncAccount(ctx.connectedAccountId, ctx.userId);
    return {
      metadata: metadata as Record<string, unknown>,
      recordsProcessed: sumNumericValues(metadata),
    };
  }
}

function sumNumericValues(value: unknown): number | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const total = Object.values(value as Record<string, unknown>).reduce<number>((sum, item) => {
    return typeof item === 'number' ? sum + item : sum;
  }, 0);
  return total > 0 ? total : undefined;
}
