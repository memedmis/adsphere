import type { CheckerResult } from './types';

export type AuditScanFinding = {
  issueCode: string;
  landingPageUrl: string;
  evidence: ReturnType<typeof auditFindingEvidence>;
};

/** Maps professional checker IDs to legacy alert issue codes for backward compatibility. */
export const CHECKER_TO_LEGACY_ISSUE: Record<string, string> = {
  'http.status': 'PAGE_DOWN',
  'http.ssl': 'SSL_INVALID',
  'http.https': 'SSL_INVALID',
  'main.robots.full_block': 'ROBOTS_FULL_SITE_BLOCKED',
  'ad.adv.robots.full_block': 'ROBOTS_ADV_FULL_SITE_BLOCKED',
  'ad.ads.robots.full_block': 'ROBOTS_ADS_FULL_SITE_BLOCKED',
  'ad.landing.robots.full_block': 'ROBOTS_SUBDOMAIN_FULL_SITE_BLOCKED',
  'ad.lp.robots.full_block': 'ROBOTS_SUBDOMAIN_FULL_SITE_BLOCKED',
  'main.robots.adsbot': 'ROBOTS_BLOCKED',
  'google_tags.gtm': 'GTM_MISSING',
  'google_tags.ga4': 'GA4_MISSING',
  'google_tags.ads': 'ADS_CONVERSION_MISSING',
  'google_tags.consent': 'CONSENT_MODE_OFF',
  'google_tags.enhanced': 'ENHANCED_CONVERSION_MISSING',
  'http.load_time': 'SLOW_PAGE',
  'http.redirect_chain': 'REDIRECT_ERROR',
  'html.meta_robots': 'ROBOTS_BLOCKED',
  'landing.not_404': 'HTTP_404',
  'landing.robots_ok': 'ROBOTS_FULL_SITE_BLOCKED',
  'performance.js_errors': 'JS_ERROR',
  'performance.pagespeed': 'PAGESPEED_LOW',
};

export function isRobotsFullSiteIssueCode(issueCode: string): boolean {
  return /^ROBOTS_(FULL_SITE|ADS_FULL_SITE|ADV_FULL_SITE|SUBDOMAIN_FULL_SITE)_BLOCKED$/.test(issueCode);
}

export function legacyIssueCodesFromAudit(results: CheckerResult[]): string[] {
  const codes = new Set<string>();
  for (const result of results) {
    if (result.severity === 'SKIPPED' || result.severity === 'SUCCESS') continue;
    const legacy = CHECKER_TO_LEGACY_ISSUE[result.id];
    if (legacy) {
      if (result.severity === 'CRITICAL' || (result.severity === 'WARNING' && legacy)) {
        codes.add(legacy);
      }
    }
    if (result.severity === 'CRITICAL' && result.id === 'http.status') {
      const code = Number(result.foundValue);
      if (code === 404) codes.add('HTTP_404');
      else if (code >= 500) codes.add('HTTP_500');
      else codes.add('PAGE_DOWN');
    }
  }
  return [...codes];
}

export function resolveFindingUrl(result: CheckerResult, scannedUrl: string): string {
  const robotsUrl = result.evidence.find(
    (item) => item.label === 'robots.txt URL' || item.label === 'robots.txt adresi',
  )?.value;
  if (robotsUrl) {
    try {
      const parsed = new URL(robotsUrl);
      return `${parsed.origin}/`;
    } catch {
      /* fall through */
    }
  }

  if (result.id.startsWith('ad.ads.')) {
    try {
      const root = new URL(scannedUrl).hostname.replace(/^www\./, '').replace(/^(adv|ads|lp|landing)\./, '');
      return `https://ads.${root}/`;
    } catch {
      /* fall through */
    }
  }

  if (result.id.startsWith('ad.adv.')) {
    try {
      const root = new URL(scannedUrl).hostname.replace(/^www\./, '').replace(/^(adv|ads|lp|landing)\./, '');
      return `https://adv.${root}/`;
    } catch {
      /* fall through */
    }
  }

  return scannedUrl;
}

export function findingsFromAuditResults(
  auditResults: CheckerResult[],
  scannedUrl: string,
): AuditScanFinding[] {
  const map = new Map<string, AuditScanFinding>();

  for (const result of auditResults) {
    if (result.severity === 'SKIPPED' || result.severity === 'SUCCESS') continue;
    const legacy = CHECKER_TO_LEGACY_ISSUE[result.id];
    if (!legacy) continue;
    if (result.severity !== 'CRITICAL' && result.severity !== 'WARNING') continue;

    const landingPageUrl = resolveFindingUrl(result, scannedUrl);
    const finding: AuditScanFinding = {
      issueCode: legacy,
      landingPageUrl,
      evidence: auditFindingEvidence(result),
    };
    map.set(`${legacy}::${landingPageUrl.replace(/\/+$/, '')}`, finding);
  }

  return [...map.values()];
}

export function primaryLegacyIssueForUrl(
  auditResults: CheckerResult[],
  scannedUrl: string,
): string | null {
  let scannedHost = '';
  try {
    scannedHost = new URL(scannedUrl).hostname.toLowerCase();
  } catch {
    return primaryLegacyIssue(legacyIssueCodesFromAudit(auditResults));
  }

  const hostRelevant = auditResults.filter((result) => {
    if (result.severity === 'SKIPPED' || result.severity === 'SUCCESS') return false;
    if (!CHECKER_TO_LEGACY_ISSUE[result.id]) return false;
    try {
      return new URL(resolveFindingUrl(result, scannedUrl)).hostname.toLowerCase() === scannedHost;
    } catch {
      return false;
    }
  });

  const hostCodes = legacyIssueCodesFromAudit(hostRelevant);
  if (hostCodes.length > 0) return primaryLegacyIssue(hostCodes);
  return primaryLegacyIssue(legacyIssueCodesFromAudit(auditResults));
}

export function primaryLegacyIssue(codes: string[]): string | null {
  const priority = [
    'ROBOTS_FULL_SITE_BLOCKED',
    'ROBOTS_ADS_FULL_SITE_BLOCKED',
    'ROBOTS_ADV_FULL_SITE_BLOCKED',
    'ROBOTS_SUBDOMAIN_FULL_SITE_BLOCKED',
    'PAGE_DOWN',
    'HTTP_404',
    'HTTP_500',
    'SSL_INVALID',
    'GTM_MISSING',
    'ADS_CONVERSION_MISSING',
    'GA4_MISSING',
    'ROBOTS_BLOCKED',
    'SLOW_PAGE',
    'PAGESPEED_LOW',
    'CONSENT_MODE_OFF',
  ];
  for (const p of priority) {
    if (codes.includes(p)) return p;
  }
  return codes[0] ?? null;
}

export function auditFindingEvidence(result: CheckerResult) {
  const robotsUrl = result.evidence.find((item) => item.label === 'robots.txt URL')?.value;
  return {
    scannedUrl: robotsUrl ?? result.url,
    checkedAt: result.checkedAt,
    items: [
      ...result.evidence,
      ...(result.foundValue ? [{ label: 'Bulunan', value: result.foundValue, kind: 'text' as const }] : []),
      ...(result.expectedValue ? [{ label: 'Beklenen', value: result.expectedValue, kind: 'text' as const }] : []),
      ...(result.recommendation
        ? [{ label: 'Çözüm', value: result.recommendation, kind: 'text' as const }]
        : []),
    ],
  };
}
