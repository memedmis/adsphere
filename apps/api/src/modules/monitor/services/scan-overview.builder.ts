import type { CheckerResult } from '../checkers/types';

export type ScanOverviewStatus = 'ok' | 'warning' | 'critical';

export type ScanOverviewRow = {
  area: string;
  status: ScanOverviewStatus;
  statusLabel: string;
  detail?: string;
};

function matchesAny(id: string, patterns: string[]): boolean {
  return patterns.some((p) => id === p || id.startsWith(`${p}.`) || id.includes(p));
}

function pickResults(results: CheckerResult[], patterns: string[]): CheckerResult[] {
  return results.filter((r) => matchesAny(r.id, patterns));
}

function worstStatus(results: CheckerResult[]): ScanOverviewStatus {
  const active = results.filter((r) => r.status !== 'skipped');
  if (active.some((r) => r.status === 'critical')) return 'critical';
  if (active.some((r) => r.status === 'warning')) return 'warning';
  if (active.some((r) => r.status === 'success')) return 'ok';
  return 'ok';
}

function statusLabel(status: ScanOverviewStatus): string {
  if (status === 'ok') return 'Tamam';
  if (status === 'critical') return 'Kritik';
  return 'Uyarı';
}

function detailFromResults(results: CheckerResult[], fallback?: string): string | undefined {
  const bad = results.filter((r) => r.status === 'critical' || r.status === 'warning');
  if (!bad.length) return fallback;
  const top = bad[0];
  return top.foundValue ?? top.title ?? fallback;
}

/** Birden fazla sayfa taramasından en kötü durumu birleştirir. */
export function mergeAuditResults(auditSets: CheckerResult[][]): CheckerResult[] {
  const byId = new Map<string, CheckerResult>();
  const rank = (s: CheckerResult['status']) =>
    s === 'critical' ? 3 : s === 'warning' ? 2 : s === 'success' ? 1 : 0;

  for (const set of auditSets) {
    for (const result of set) {
      const existing = byId.get(result.id);
      if (!existing || rank(result.status) > rank(existing.status)) {
        byId.set(result.id, result);
      }
    }
  }

  return [...byId.values()];
}

function formatRobotsDetail(results: CheckerResult[]): string | undefined {
  const bad = results.filter((r) => r.status === 'critical' || r.status === 'warning');
  if (!bad.length) return undefined;
  return bad
    .map((r) => {
      const host = r.id.includes('ad.ads')
        ? 'ads'
        : r.id.includes('ad.adv')
          ? 'adv'
          : r.id.startsWith('main.')
            ? 'www'
            : 'alt alan';
      return `${host}: ${r.foundValue ?? r.title}`;
    })
    .join(' · ');
}

export function buildScanOverview(auditResults: CheckerResult[], siteUrl?: string): ScanOverviewRow[] {
  if (!auditResults.length) return [];

  const tagResults = pickResults(auditResults, [
    'google_tags.gtm',
    'google_tags.ga4',
    'google_tags.ads',
    'google_tags.consent',
    'landing.gtm_required',
    'landing.ga4_required',
    'landing.ads_tag',
    'landing.consent_mode',
  ]);
  const tagStatus = worstStatus(tagResults);

  const conversionResults = pickResults(auditResults, [
    'forms.',
    'cta.',
    'phone.',
    'whatsapp.',
    'landing.cta_visible',
    'landing.form_visible',
    'landing.whatsapp_visible',
  ]);
  const conversionStatus = worstStatus(conversionResults);

  const robotsResults = pickResults(auditResults, [
    'robots.full_block',
    'main.robots.full_block',
    'ad.ads.robots.full_block',
    'ad.adv.robots.full_block',
  ]);

  let scopedRobots = robotsResults;
  if (siteUrl) {
    try {
      const host = new URL(siteUrl).hostname.toLowerCase();
      if (host.startsWith('ads.')) {
        scopedRobots = robotsResults.filter((r) => r.id.includes('ad.ads') || r.id.startsWith('main.'));
      } else if (host.startsWith('adv.')) {
        scopedRobots = robotsResults.filter((r) => r.id.includes('ad.adv') || r.id.startsWith('main.'));
      } else {
        scopedRobots = robotsResults.filter((r) => r.id.startsWith('main.'));
      }
    } catch {
      /* keep all */
    }
  }

  const robotsStatus = worstStatus(scopedRobots.length ? scopedRobots : robotsResults);
  const robotsDetailSource = scopedRobots.length ? scopedRobots : robotsResults;

  const seoResults = pickResults(auditResults, [
    'images.alt_missing',
    'headings.h1',
    'html.title',
    'html.meta',
    'seo.schema',
  ]);
  const seoStatus = worstStatus(seoResults);

  const perfResults = pickResults(auditResults, [
    'http.ttfb',
    'http.ssl_expiry',
    'http.load_time',
    'performance.compression',
    'performance.cache',
    'performance.lazy_load',
    'performance.js_errors',
  ]);
  const perfStatus = worstStatus(perfResults);

  const pageSpeedResult = auditResults.find((r) => r.id === 'performance.pagespeed');
  const pageSpeedSkipReason = pageSpeedResult?.evidence.find((e) => e.label === 'Durum')?.value;
  const pageSpeedSkipped = pageSpeedResult?.status === 'skipped';
  const pageSpeedScore = pageSpeedResult?.foundValue;
  const showPageSpeedRow =
    pageSpeedResult &&
    (!pageSpeedSkipped ||
      pageSpeedSkipReason === 'no_api_key' ||
      pageSpeedSkipReason === 'disabled' ||
      pageSpeedSkipReason === 'api_error');

  const rows: ScanOverviewRow[] = [
    {
      area: 'GTM / GA4 / Ads tag / Consent',
      status: tagStatus,
      statusLabel: tagStatus === 'ok' ? 'Tamam' : statusLabel(tagStatus),
      detail:
        tagStatus === 'ok'
          ? 'GTM, GA4, Ads dönüşüm ve Consent Mode tespit edildi.'
          : detailFromResults(tagResults, 'Tag eksik veya hatalı'),
    },
    {
      area: 'Form, telefon, WhatsApp CTA',
      status: conversionStatus,
      statusLabel: conversionStatus === 'ok' ? 'Tamam' : statusLabel(conversionStatus),
      detail:
        conversionStatus === 'ok'
          ? 'Form, tel: link ve WhatsApp CTA mevcut.'
          : detailFromResults(conversionResults, 'Dönüşüm öğesi eksik'),
    },
    {
      area: 'robots.txt (ads/adv/www)',
      status: robotsStatus,
      statusLabel:
        robotsStatus === 'critical'
          ? 'Kritik — Disallow: /'
          : robotsStatus === 'warning'
            ? 'Uyarı'
            : 'Tamam',
      detail:
        robotsStatus === 'ok'
          ? 'Bu hostname için Disallow: / engeli yok (/wp-admin/ engeli normal).'
          : formatRobotsDetail(robotsDetailSource) ?? detailFromResults(robotsDetailSource, 'Disallow: / veya robots hatası'),
    },
    {
      area: 'SEO (alt text, H1, schema)',
      status: seoStatus,
      statusLabel: seoStatus === 'ok' ? 'Tamam' : 'Uyarı — skoru düşürüyor',
      detail:
        seoStatus === 'ok'
          ? 'Temel SEO kontrolleri geçti.'
          : detailFromResults(seoResults, 'Alt text, H1 veya schema uyarıları'),
    },
    {
      area: 'Performans (TTFB / SSL)',
      status: perfStatus,
      statusLabel: perfStatus === 'ok' ? 'Tamam' : 'Hafif yavaş',
      detail:
        perfStatus === 'ok'
          ? 'Yükleme süresi kabul edilebilir.'
          : detailFromResults(perfResults, 'TTFB veya SSL uyarısı'),
    },
  ];

  if (showPageSpeedRow && pageSpeedResult) {
    if (pageSpeedSkipped) {
      rows.push({
        area: 'Google PageSpeed (Lighthouse)',
        status: 'warning',
        statusLabel: pageSpeedScore ?? 'Yapılandırılmadı',
        detail: pageSpeedResult.evidence.find((e) => e.label === 'Not')?.value,
      });
    } else {
      const psStatus: ScanOverviewStatus =
        pageSpeedResult.status === 'critical'
          ? 'critical'
          : pageSpeedResult.status === 'warning'
            ? 'warning'
            : 'ok';
      const lcp = pageSpeedResult.evidence.find((e) => e.label === 'LCP')?.value;
      const cls = pageSpeedResult.evidence.find((e) => e.label === 'CLS')?.value;
      rows.push({
        area: 'Google PageSpeed (Lighthouse)',
        status: psStatus,
        statusLabel: pageSpeedScore ?? (psStatus === 'ok' ? 'Tamam' : 'Düşük'),
        detail: [pageSpeedScore && `Performans ${pageSpeedScore}`, lcp && `LCP ${lcp}`, cls && `CLS ${cls}`]
          .filter(Boolean)
          .join(' · '),
      });
    }
  }

  return rows;
}

export function auditResultsFromHealthCheck(checks: unknown): CheckerResult[] {
  const payload = checks as { auditResults?: CheckerResult[] } | null;
  return Array.isArray(payload?.auditResults) ? payload.auditResults : [];
}
