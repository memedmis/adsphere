export type CheckerSeverity = 'SUCCESS' | 'WARNING' | 'CRITICAL' | 'SKIPPED';

export type CheckerStatus = 'success' | 'warning' | 'critical' | 'skipped';

export type CheckerCategory =
  | 'http'
  | 'robots'
  | 'sitemap'
  | 'html'
  | 'headings'
  | 'google_tags'
  | 'marketing_tags'
  | 'forms'
  | 'cta'
  | 'phone'
  | 'whatsapp'
  | 'email'
  | 'social'
  | 'performance'
  | 'security'
  | 'seo'
  | 'images'
  | 'mobile'
  | 'landing_health'
  | 'google_ads';

export interface CheckerEvidenceItem {
  label: string;
  value: string;
  kind?: 'code' | 'text' | 'url' | 'bool';
}

export interface CheckerResult {
  id: string;
  category: CheckerCategory;
  title: string;
  description: string;
  severity: CheckerSeverity;
  status: CheckerStatus;
  evidence: CheckerEvidenceItem[];
  recommendation?: string;
  metadata?: Record<string, unknown>;
  url: string;
  foundValue?: string;
  expectedValue?: string;
  checkedAt: string;
}

export interface CheckerContext {
  url: string;
  organizationId: string;
  monitorSiteId: string;
  landingPageId?: string;
  adsAccountConnected: boolean;
  page: PageContext;
}

export interface RobotsAgentAnalysis {
  agent: string;
  blocked: boolean;
  fullSiteBlocked: boolean;
  rules: string[];
}

export interface RobotsAnalysis {
  url: string;
  reachable: boolean;
  httpCode?: number;
  snippet?: string;
  syntaxErrors: string[];
  hasSitemap: boolean;
  sitemapUrls: string[];
  fullSiteBlocked: boolean;
  pathBlocked: boolean;
  agents: RobotsAgentAnalysis[];
}

export interface SitemapProbe {
  path: string;
  url: string;
  httpCode?: number;
  reachable: boolean;
}

export interface ParsedHtml {
  title?: string;
  titleLength: number;
  metaDescription?: string;
  metaDescriptionLength: number;
  canonical?: string;
  metaRobots?: string;
  viewport?: string;
  charset?: string;
  language?: string;
  h1Texts: string[];
  h2Count: number;
  hasGTM: boolean;
  hasGA4: boolean;
  hasAdsConversion: boolean;
  hasGtag: boolean;
  hasGTTag: boolean;
  hasConsentMode: boolean;
  hasEnhancedConversion: boolean;
  hasConversionLinker: boolean;
  hasGscVerification: boolean;
  hasMetaPixel: boolean;
  hasTikTokPixel: boolean;
  hasLinkedInInsight: boolean;
  hasClarity: boolean;
  hasHotjar: boolean;
  hasPinterest: boolean;
  forms: FormAnalysis[];
  ctaMatches: string[];
  telLinks: string[];
  mailtoLinks: string[];
  whatsappLinks: string[];
  socialLinks: Record<string, string[]>;
  images: ImageAnalysis[];
  openGraph: Record<string, string>;
  twitterCard: Record<string, string>;
  hreflang: string[];
  jsonLdBlocks: string[];
  jsonLdTypes: string[];
  lazyLoadImages: number;
  noAltImages: number;
  webpImages: number;
  largeImages: number;
  hasMobileViewport: boolean;
  fontSizeIssues: boolean;
}

export interface FormAnalysis {
  action?: string;
  method?: string;
  inputCount: number;
  hasSubmit: boolean;
  requiredCount: number;
  hasAjaxHint: boolean;
}

export interface ImageAnalysis {
  src: string;
  alt?: string;
  loading?: string;
  isWebp: boolean;
  estimatedLarge: boolean;
}

export interface SecurityHeaders {
  hsts?: string;
  csp?: string;
  referrerPolicy?: string;
  xFrameOptions?: string;
  xContentTypeOptions?: string;
  permissionsPolicy?: string;
  hasMixedContentHints: boolean;
}

export interface PageContext {
  url: string;
  finalUrl: string;
  html: string;
  httpCode: number;
  headers: Record<string, string>;
  redirectChain: RedirectHop[];
  loadTimeMs: number;
  ttfbMs: number;
  sslValid: boolean;
  sslExpiresAt?: string;
  sslIssuer?: string;
  networkErrors: string[];
  robots: RobotsAnalysis;
  adSubdomainRobots: Record<string, RobotsAnalysis>;
  sitemapProbes: SitemapProbe[];
  parsed: ParsedHtml;
  security: SecurityHeaders;
  performanceHints: {
    missingScripts: string[];
    missingStyles: string[];
    asset404Hints: string[];
    compressionHint?: string;
    cacheHint?: string;
  };
  pageSpeed?: import('../services/pagespeed.service').PageSpeedResult | null;
  pageSpeedSkipReason?: import('../services/pagespeed.service').PageSpeedSkipReason;
  playwright?: {
    jsErrorCount: number;
    consoleErrorCount: number;
    conversionRequestSent: boolean;
    ga4EventSent: boolean;
    cls?: number;
  };
}

export interface RedirectHop {
  url: string;
  status: number;
}

export interface MonitorChecker {
  id: string;
  category: CheckerCategory;
  title: string;
  description: string;
  run(ctx: CheckerContext): CheckerResult | Promise<CheckerResult>;
}

export interface AuditSummary {
  total: number;
  success: number;
  warning: number;
  critical: number;
  skipped: number;
  score: number;
}

export function severityToStatus(severity: CheckerSeverity): CheckerStatus {
  if (severity === 'SUCCESS') return 'success';
  if (severity === 'WARNING') return 'warning';
  if (severity === 'CRITICAL') return 'critical';
  return 'skipped';
}

export function buildResult(
  checker: Pick<MonitorChecker, 'id' | 'category' | 'title' | 'description'>,
  ctx: CheckerContext,
  input: {
    severity: CheckerSeverity;
    description?: string;
    evidence?: CheckerEvidenceItem[];
    recommendation?: string;
    metadata?: Record<string, unknown>;
    foundValue?: string;
    expectedValue?: string;
  },
): CheckerResult {
  return {
    id: checker.id,
    category: checker.category,
    title: checker.title,
    description: input.description ?? checker.description,
    severity: input.severity,
    status: severityToStatus(input.severity),
    evidence: input.evidence ?? [],
    recommendation: input.recommendation,
    metadata: input.metadata,
    url: ctx.url,
    foundValue: input.foundValue,
    expectedValue: input.expectedValue,
    checkedAt: new Date().toISOString(),
  };
}

export function skippedResult(
  checker: Pick<MonitorChecker, 'id' | 'category' | 'title' | 'description'>,
  ctx: CheckerContext,
  reason: string,
): CheckerResult {
  return buildResult(checker, ctx, {
    severity: 'SKIPPED',
    description: reason,
    evidence: [{ label: 'Durum', value: 'Kontrol edilmedi', kind: 'text' }],
    recommendation: reason,
    foundValue: '—',
    expectedValue: '—',
  });
}
