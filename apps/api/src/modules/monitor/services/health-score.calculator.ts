import { getSmartIssue } from './issue-catalog';

export interface HealthBreakdown {
  tags: number;
  consent: number;
  jsErrors: number;
  http: number;
  ga4: number;
  ads: number;
  landingPage: number;
  cwv: number;
}

export interface HealthResult {
  score: number;
  label: string;
  breakdown: HealthBreakdown;
  issues: string[];
}

const WEIGHTS = {
  tags: 20,
  consent: 10,
  jsErrors: 10,
  http: 20,
  ga4: 15,
  ads: 15,
  landingPage: 5,
  cwv: 5,
};

export function scoreLabel(score: number): string {
  if (score >= 90) return 'Mükemmel';
  if (score >= 75) return 'İyi';
  if (score >= 50) return 'Uyarı';
  return 'Kritik';
}

export function calculateHealthScore(input: {
  checks?: Record<string, boolean>;
  issueCodes?: string[];
}): HealthResult {
  const issues = input.issueCodes ?? [];
  const penalties = { tags: 0, consent: 0, jsErrors: 0, http: 0, ga4: 0, ads: 0, landingPage: 0, cwv: 0 };

  for (const code of issues) {
    const issue = getSmartIssue(code);
    if (code.includes('GTM') || code.includes('GA4') || code.includes('ADS_CONVERSION') || code.includes('ENHANCED')) {
      penalties.tags += issue.scorePenalty;
    } else if (code.includes('CONSENT')) {
      penalties.consent += issue.scorePenalty;
    } else if (code.includes('JS')) {
      penalties.jsErrors += issue.scorePenalty;
    } else if (code.includes('HTTP') || code.includes('PAGE') || code.includes('SSL') || code.includes('REDIRECT') || code.includes('ROBOTS')) {
      penalties.http += issue.scorePenalty;
    } else if (code.includes('SLOW') || code.includes('CWV')) {
      penalties.cwv += issue.scorePenalty;
    } else {
      penalties.landingPage += issue.scorePenalty;
    }
  }

  const checks = input.checks ?? {};
  if (checks.gtmLoaded === false) penalties.tags = Math.max(penalties.tags, 20);
  if (checks.ga4Present === false) penalties.ga4 = Math.max(penalties.ga4, 10);
  if (checks.adsConversionPresent === false) penalties.ads = Math.max(penalties.ads, 20);
  if (checks.consentModeWorking === false) penalties.consent = Math.max(penalties.consent, 10);
  if (checks.pageLoads === false) penalties.http = Math.max(penalties.http, 25);
  if (checks.sslValid === false) penalties.http = Math.max(penalties.http, 15);

  const breakdown: HealthBreakdown = {
    tags: Math.max(0, WEIGHTS.tags - Math.min(WEIGHTS.tags, penalties.tags)),
    consent: Math.max(0, WEIGHTS.consent - Math.min(WEIGHTS.consent, penalties.consent)),
    jsErrors: Math.max(0, WEIGHTS.jsErrors - Math.min(WEIGHTS.jsErrors, penalties.jsErrors)),
    http: Math.max(0, WEIGHTS.http - Math.min(WEIGHTS.http, penalties.http)),
    ga4: Math.max(0, WEIGHTS.ga4 - Math.min(WEIGHTS.ga4, penalties.ga4)),
    ads: Math.max(0, WEIGHTS.ads - Math.min(WEIGHTS.ads, penalties.ads)),
    landingPage: Math.max(0, WEIGHTS.landingPage - Math.min(WEIGHTS.landingPage, penalties.landingPage)),
    cwv: Math.max(0, WEIGHTS.cwv - Math.min(WEIGHTS.cwv, penalties.cwv)),
  };

  const totalWeight = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  const earned = Object.values(breakdown).reduce((a, b) => a + b, 0);
  const score = Math.round((earned / totalWeight) * 100);

  return { score, label: scoreLabel(score), breakdown, issues };
}

export function scoreToHealthLevel(score: number): 'HEALTHY' | 'WARNING' | 'CRITICAL' {
  if (score >= 75) return 'HEALTHY';
  if (score >= 50) return 'WARNING';
  return 'CRITICAL';
}
