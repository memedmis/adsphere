import { ConnectedAccount, IntegrationProvider } from '@prisma/client';

export interface SyncContext {
  connectedAccountId: string;
  organizationId: string;
  provider: IntegrationProvider;
  userId: string;
}

export interface SyncResult {
  recordsProcessed?: number;
  metadata?: Record<string, unknown>;
  skipped?: boolean;
  reason?: string;
  checkpoint?: string;
}

export interface IntegrationSyncPlugin {
  readonly provider: IntegrationProvider;
  supports(account: ConnectedAccount): boolean;
  sync(ctx: SyncContext): Promise<SyncResult>;
}

export interface OrganizationSyncContext {
  organizationId: string;
  userId: string;
}

export interface OrganizationSyncPlugin {
  readonly source: IntegrationProvider;
  isEnabled(organizationId: string): Promise<boolean>;
  syncOrganization(ctx: OrganizationSyncContext): Promise<SyncResult>;
}
