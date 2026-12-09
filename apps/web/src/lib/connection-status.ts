import { listGoogleAdsAccounts, pickGa4Account } from '@/lib/demo-accounts';

export type ConnectedAccountLike = {
  id: string;
  provider: string;
  accountName?: string | null;
  metadata?: { type?: string } | null;
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
};

export type DataBlockReason =
  | 'no_google_oauth'
  | 'no_google_ads_account'
  | 'sync_needed'
  | 'sync_failed'
  | 'no_ga4_account'
  | 'no_data_yet';

export type DataAvailability = {
  ready: boolean;
  reason: DataBlockReason | null;
  account?: ConnectedAccountLike;
  syncError?: string | null;
};

function findGoogleOAuth(accounts: ConnectedAccountLike[]) {
  return accounts.find(
    (a) => a.provider === 'GOOGLE_ADS' && a.metadata?.type === 'oauth_credentials',
  );
}

export function getGoogleAdsAvailability(accounts: ConnectedAccountLike[]): DataAvailability {
  if (!findGoogleOAuth(accounts)) {
    return { ready: false, reason: 'no_google_oauth' };
  }

  const adsAccount = listGoogleAdsAccounts(accounts)[0];
  if (!adsAccount) {
    return { ready: false, reason: 'no_google_ads_account' };
  }

  const adsWithError = listGoogleAdsAccounts(accounts).find((a) => a.lastSyncError);
  if (adsWithError?.lastSyncError) {
    return {
      ready: false,
      reason: 'sync_failed',
      account: adsWithError,
      syncError: adsWithError.lastSyncError,
    };
  }

  const allSynced = listGoogleAdsAccounts(accounts).every((a) => a.lastSyncAt);
  if (!allSynced) {
    return { ready: false, reason: 'sync_needed', account: adsAccount };
  }

  return { ready: true, reason: null, account: adsAccount };
}

export function getGa4Availability(accounts: ConnectedAccountLike[]): DataAvailability {
  if (!findGoogleOAuth(accounts)) {
    return { ready: false, reason: 'no_google_oauth' };
  }

  const ga4Account = pickGa4Account(accounts);
  if (!ga4Account) {
    return { ready: false, reason: 'no_ga4_account' };
  }

  if (ga4Account.lastSyncError) {
    return {
      ready: false,
      reason: 'sync_failed',
      account: ga4Account,
      syncError: ga4Account.lastSyncError,
    };
  }

  if (!ga4Account.lastSyncAt) {
    return { ready: false, reason: 'sync_needed', account: ga4Account };
  }

  return { ready: true, reason: null, account: ga4Account };
}

export function getSyncableLinkedAccounts(accounts: ConnectedAccountLike[]) {
  return accounts.filter((account) => {
    if (account.provider === 'GOOGLE_ADS') {
      return account.metadata?.type === 'ads_account';
    }
    return ['GA4', 'SEARCH_CONSOLE', 'META_ADS', 'CLARITY', 'YANDEX_METRICA'].includes(
      account.provider,
    );
  });
}

export function shouldShowNoDataYet(
  availability: DataAvailability,
  hasRows: boolean,
  isLoading: boolean,
): boolean {
  if (isLoading || !availability.ready || hasRows) return false;
  return true;
}
