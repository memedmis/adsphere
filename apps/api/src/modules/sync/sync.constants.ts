export const SYNC_QUEUE = 'integration-sync';

export const SYNC_JOB = {
  HOURLY: 'hourly-sync-all',
  ACCOUNT: 'sync-account',
} as const;

export interface SyncAccountJobData {
  connectedAccountId: string;
  provider: string;
  triggeredBy?: string;
}
