import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { EmailIngestionService } from '@/modules/email-ingestion/services/email-ingestion.service';
import { EmailInboxConfigService } from '@/modules/email-ingestion/services/email-inbox-config.service';
import { OrganizationSyncContext, OrganizationSyncPlugin, SyncResult } from './sync-provider.interface';

@Injectable()
export class EmailInboxOrgSyncPlugin implements OrganizationSyncPlugin {
  readonly source = IntegrationProvider.EMAIL_INBOX;

  constructor(
    private readonly emailIngestionService: EmailIngestionService,
    private readonly inboxConfig: EmailInboxConfigService,
  ) {}

  async isEnabled(organizationId: string): Promise<boolean> {
    if (!this.inboxConfig.isImapConfigured()) return false;
    const config = this.inboxConfig.getConfig();
    return !config.organizationId || config.organizationId === organizationId;
  }

  async syncOrganization(ctx: OrganizationSyncContext): Promise<SyncResult> {
    const result = await this.emailIngestionService.syncInbox(ctx.organizationId, ctx.userId);
    return {
      recordsProcessed: result.processed,
      metadata: result as Record<string, unknown>,
      checkpoint: new Date().toISOString(),
    };
  }
}
