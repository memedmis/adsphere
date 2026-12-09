import { Injectable } from '@nestjs/common';
import { ConnectedAccount, IntegrationProvider } from '@prisma/client';
import { MetricaService } from '@/modules/metrica/metrica.service';
import { IntegrationSyncPlugin, SyncContext, SyncResult } from './sync-provider.interface';

@Injectable()
export class MetricaSyncPlugin implements IntegrationSyncPlugin {
  readonly provider = IntegrationProvider.YANDEX_METRICA;

  constructor(private readonly metricaService: MetricaService) {}

  supports(account: ConnectedAccount): boolean {
    return account.provider === IntegrationProvider.YANDEX_METRICA;
  }

  async sync(ctx: SyncContext): Promise<SyncResult> {
    const metadata = await this.metricaService.syncAccount(ctx.connectedAccountId, ctx.userId);
    return { metadata: metadata as Record<string, unknown> };
  }
}
