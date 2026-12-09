import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { QuotesService } from '@/modules/quotes/quotes.service';
import { QuoteApiService } from '@/modules/quotes/services/quote-api.service';
import { OrganizationSyncContext, OrganizationSyncPlugin, SyncResult } from './sync-provider.interface';

@Injectable()
export class QuoteSystemOrgSyncPlugin implements OrganizationSyncPlugin {
  readonly source = IntegrationProvider.QUOTE_SYSTEM;

  constructor(
    private readonly quotesService: QuotesService,
    private readonly quoteApiService: QuoteApiService,
  ) {}

  async isEnabled(organizationId: string): Promise<boolean> {
    void organizationId;
    return this.quoteApiService.isConfigured();
  }

  async syncOrganization(ctx: OrganizationSyncContext): Promise<SyncResult> {
    const result = await this.quotesService.syncFromApiScheduled(ctx.organizationId);
    return {
      recordsProcessed: result.processed,
      metadata: result as Record<string, unknown>,
      checkpoint: new Date().toISOString(),
    };
  }
}
