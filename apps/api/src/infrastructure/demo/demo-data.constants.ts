export const DEMO_GOOGLE_ADS_ACCOUNT_ID = 'demo-google-ads-account';
export const DEMO_GA4_ACCOUNT_ID = 'demo-ga4-account';
export const DEMO_GSC_ACCOUNT_ID = 'demo-gsc-account';
export const DEMO_META_ACCOUNT_ID = 'demo-meta-account';
export const DEMO_CLARITY_ACCOUNT_ID = 'demo-clarity-account';

export const DEMO_ACCOUNT_IDS = new Set([
  DEMO_GOOGLE_ADS_ACCOUNT_ID,
  DEMO_GA4_ACCOUNT_ID,
  DEMO_GSC_ACCOUNT_ID,
  DEMO_META_ACCOUNT_ID,
  DEMO_CLARITY_ACCOUNT_ID,
]);

export function isDemoAccountId(id: string): boolean {
  return DEMO_ACCOUNT_IDS.has(id) || id.startsWith('demo-');
}

export const DEMO_PERSON_ID_PREFIX = 'demo-person-';

export function isDemoPersonId(id: string): boolean {
  return id.startsWith(DEMO_PERSON_ID_PREFIX);
}
