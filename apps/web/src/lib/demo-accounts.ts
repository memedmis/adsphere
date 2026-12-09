export const DEMO_GOOGLE_ADS_ACCOUNT_ID = 'demo-google-ads-account';
export const DEMO_GA4_ACCOUNT_ID = 'demo-ga4-account';

export function listGoogleAdsAccounts(
  accounts: Array<{
    id: string;
    provider: string;
    accountName?: string | null;
    externalAccountId?: string;
    metadata?: { type?: string } | null;
    lastSyncAt?: string | null;
    lastSyncError?: string | null;
  }> | undefined,
) {
  if (!accounts?.length) return [];
  const demo = accounts.find(
    (a) => a.id === DEMO_GOOGLE_ADS_ACCOUNT_ID && a.provider === 'GOOGLE_ADS',
  );
  const real = accounts.filter(
    (a) => a.provider === 'GOOGLE_ADS' && a.metadata?.type === 'ads_account',
  );
  return demo ? [demo, ...real.filter((a) => a.id !== demo.id)] : real;
}

export function pickGoogleAdsAccount(
  accounts: Array<{ id: string; provider: string; metadata?: { type?: string } | null }> | undefined,
) {
  return listGoogleAdsAccounts(accounts)[0];
}

export function pickGa4Account(
  accounts: Array<{
    id: string;
    provider: string;
    lastSyncAt?: string | null;
    lastSyncError?: string | null;
  }> | undefined,
) {
  if (!accounts?.length) return undefined;
  return (
    accounts.find((a) => a.id === DEMO_GA4_ACCOUNT_ID && a.provider === 'GA4') ||
    accounts.find((a) => a.provider === 'GA4')
  );
}
