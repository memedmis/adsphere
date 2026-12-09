import type { TranslationKey } from '@/lib/i18n';

type FriendlyError = {
  messageKey: TranslationKey;
  technical?: string;
};

const PATTERNS: Array<{ test: RegExp | ((msg: string) => boolean); key: TranslationKey }> = [
  {
    test: /API sunucusuna bağlanılamadı|Failed to fetch|fetch failed|ECONNREFUSED|network/i,
    key: 'errorApiUnreachable',
  },
  {
    test: /Oturum süresi doldu|session expired|unauthorized/i,
    key: 'errorSessionExpired',
  },
  {
    test: /refresh token|invalid_grant|Token has been expired|oturumu geçersiz|Yeniden Bağla/i,
    key: 'errorOAuthExpired',
  },
  {
    test: /izinleri eksik|Insufficient Permission|insufficient authentication scopes/i,
    key: 'errorGooglePermissions',
  },
  {
    test: /DEVELOPER_TOKEN|developer token|GOOGLE_ADS_DEVELOPER_TOKEN/i,
    key: 'errorDeveloperToken',
  },
  {
    test: /googleads\.googleapis\.com|Google Ads API has not been used|Google Ads API Cloud/i,
    key: 'errorGoogleApiAccess',
  },
  {
    test: /analyticsadmin\.googleapis\.com|Analytics Admin API|analyticsdata\.googleapis\.com|Analytics Data API/i,
    key: 'errorGoogleApiAccess',
  },
  {
    test: /searchconsole\.googleapis\.com|Search Console API etkin değil/i,
    key: 'errorGoogleApiAccess',
  },
  {
    test: /Google Ads hesabı|ads account|CUSTOMER_NOT_ENABLED|USER_PERMISSION_DENIED|test accounts|No accessible Google Ads/i,
    key: 'errorAdsNotFound',
  },
  {
    test: /UNRECOGNIZED_FIELD|query_error|Google Ads senkronizasyonu|Google Ads hesapları/i,
    key: 'errorGoogleAdsSync',
  },
  {
    test: /Search Console sitesi|search console|gsc/i,
    key: 'errorGscNotFound',
  },
];

export function mapIntegrationError(raw: string | null | undefined): FriendlyError {
  const technical = raw?.trim() || undefined;
  if (!technical) {
    return { messageKey: 'errorGeneric' };
  }
  for (const { test, key } of PATTERNS) {
    const matches = typeof test === 'function' ? test(technical) : test.test(technical);
    if (matches) return { messageKey: key, technical };
  }
  return { messageKey: 'errorGeneric', technical };
}

export function getQueryError(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof Error) return error.message;
  return String(error);
}
