import type { PageAnalysis } from './tag-validation.service';
import { isRobotsFullSiteIssueCode } from '../checkers/audit-legacy-map';

export type AlertEvidenceItem = {
  label: string;
  value: string;
  kind?: 'code' | 'text' | 'url' | 'bool';
};

export type AlertEvidence = {
  scannedUrl: string;
  checkedAt: string;
  httpCode?: number;
  loadTimeMs?: number;
  items: AlertEvidenceItem[];
};

export function buildAlertEvidence(
  issueCode: string,
  url: string,
  analysis: PageAnalysis,
  meta: { checkedAt: Date; errors?: string[]; warnings?: string[] },
): AlertEvidence {
  const items: AlertEvidenceItem[] = [
    { label: 'Taranan URL', value: url, kind: 'url' },
    { label: 'HTTP durumu', value: String(analysis.httpCode || '—') },
    { label: 'Yükleme süresi', value: `${analysis.loadTimeMs} ms` },
  ];

  if (analysis.finalUrl && analysis.finalUrl !== url) {
    items.push({ label: 'Yönlendirilen URL', value: analysis.finalUrl, kind: 'url' });
  }

  items.push(
    { label: 'GTM', value: analysis.hasGTM ? 'Tespit edildi' : 'Bulunamadı', kind: 'bool' },
    { label: 'GA4', value: analysis.hasGA4 ? 'Tespit edildi' : 'Bulunamadı', kind: 'bool' },
    {
      label: 'Ads dönüşüm sinyali',
      value: analysis.hasAdsConversion ? 'Tespit edildi' : 'Bulunamadı',
      kind: 'bool',
    },
    {
      label: 'Consent Mode',
      value: analysis.consentModeDetected ? 'Tespit edildi' : 'Bulunamadı',
      kind: 'bool',
    },
  );

  if (
    issueCode === 'ROBOTS_FULL_SITE_BLOCKED' ||
    issueCode === 'ROBOTS_ADS_FULL_SITE_BLOCKED' ||
    issueCode === 'ROBOTS_ADV_FULL_SITE_BLOCKED' ||
    issueCode === 'ROBOTS_SUBDOMAIN_FULL_SITE_BLOCKED' ||
    issueCode === 'ROBOTS_BLOCKED'
  ) {
    if (analysis.robotsTxtUrl) {
      items.push({ label: 'robots.txt adresi', value: analysis.robotsTxtUrl, kind: 'url' });
    }
    if (analysis.robotsTxtSnippet) {
      items.push({
        label: 'robots.txt içeriği (kanıt)',
        value: analysis.robotsTxtSnippet,
        kind: 'code',
      });
    }
    items.push({
      label: 'Sonuç',
      value: analysis.robotsFullSiteBlocked
        ? 'User-agent: * için Disallow: / bulundu — tüm site engelli'
        : 'Sayfa yolu robots.txt kurallarına göre engellenmiş olabilir',
    });
  }

  if (issueCode === 'ADS_CONVERSION_MISSING') {
    items.push({
      label: 'Kontrol yöntemi',
      value:
        'Google Ads hesabı bağlantısı gerekmez. AdSphere sayfayı dışarıdan indirip HTML kaynağında arama yapar (API veya reklam paneli kullanılmaz).',
    });
    items.push({
      label: 'HTML taraması',
      value:
        'Sayfa kaynağında AW-*, GT-* (Ads), googleads.g.doubleclick.net veya gtag conversion çağrısı arandı — eşleşme yok.',
    });
    if (analysis.hasGTM) {
      items.push({
        label: 'Not',
        value:
          'GTM tespit edildi. Dönüşüm etiketi GTM container içindeyse HTML\'de görünmeyebilir; tarayıcı testi ile doğrulanır.',
      });
    }
  }

  if (issueCode === 'GTM_MISSING') {
    items.push({
      label: 'HTML taraması',
      value: 'googletagmanager.com/gtm.js veya GTM- container ID arandı — bulunamadı.',
    });
  }

  if (issueCode === 'GA4_MISSING') {
    items.push({
      label: 'HTML taraması',
      value: 'G- measurement ID veya gtag config arandı — bulunamadı.',
    });
  }

  for (const err of meta.errors ?? []) {
    if (/Executable doesn't exist|playwright install|browserType\.launch/i.test(err)) continue;
    items.push({ label: 'Hata', value: err });
  }
  for (const warn of meta.warnings ?? []) {
    items.push({ label: 'Uyarı detayı', value: warn });
  }

  return {
    scannedUrl: url,
    checkedAt: meta.checkedAt.toISOString(),
    httpCode: analysis.httpCode || undefined,
    loadTimeMs: analysis.loadTimeMs,
    items,
  };
}

type StoredScanMeta = {
  robotsTxtUrl?: string;
  robotsTxtSnippet?: string;
  hasGTM?: boolean;
  hasGA4?: boolean;
  hasAdsConversion?: boolean;
  consentModeDetected?: boolean;
  finalUrl?: string;
};

export function buildEvidenceFromHealthCheck(
  issueCode: string,
  url: string,
  check: {
    httpCode: number | null;
    loadTimeMs: number | null;
    createdAt: Date;
    errors: unknown;
    warnings: unknown;
    checks: unknown;
  },
): AlertEvidence {
  const flags = (check.checks as Record<string, unknown> | null) ?? {};
  const scanMeta = (flags.scanMeta as StoredScanMeta | undefined) ?? {};
  const errors = Array.isArray(check.errors) ? (check.errors as string[]) : [];
  const warnings = Array.isArray(check.warnings) ? (check.warnings as string[]) : [];

  const pseudoAnalysis = {
    html: '',
    httpCode: check.httpCode ?? 0,
    loadTimeMs: check.loadTimeMs ?? 0,
    finalUrl: scanMeta.finalUrl ?? url,
    redirectCount: 0,
    networkErrors: [],
    hasGtag: false,
    hasGTM: Boolean(scanMeta.hasGTM ?? flags.gtmLoaded),
    hasGA4: Boolean(scanMeta.hasGA4 ?? flags.ga4Present),
    hasAdsConversion: Boolean(scanMeta.hasAdsConversion ?? flags.adsConversionPresent),
    consentModeDetected: Boolean(scanMeta.consentModeDetected ?? flags.consentModeWorking),
    enhancedConversionDetected: Boolean(flags.enhancedConversion),
    sslValid: flags.sslValid !== false,
    robotsBlocked: flags.robotsOk === false,
    robotsFullSiteBlocked: isRobotsFullSiteIssueCode(issueCode),
    robotsTxtUrl: scanMeta.robotsTxtUrl,
    robotsTxtSnippet: scanMeta.robotsTxtSnippet,
  };

  return buildAlertEvidence(issueCode, url, pseudoAnalysis, {
    checkedAt: check.createdAt,
    errors,
    warnings,
  });
}

export function suppressRedundantFindings<T extends { issueCode: string; landingPageUrl: string }>(
  findings: T[],
): T[] {
  const fullSiteHosts = new Set(
    findings
      .filter((f) => isRobotsFullSiteIssueCode(f.issueCode))
      .map((f) => hostnameFromUrl(f.landingPageUrl)),
  );

  return findings.filter((f) => {
    if (f.issueCode !== 'ROBOTS_BLOCKED') return true;
    return !fullSiteHosts.has(hostnameFromUrl(f.landingPageUrl));
  });
}

function hostnameFromUrl(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url.replace(/^https?:\/\//, '').split('/')[0] || url;
  }
}
