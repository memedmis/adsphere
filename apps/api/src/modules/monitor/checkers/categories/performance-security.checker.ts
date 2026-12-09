import { createChecker } from '../base/create-checker';
import type { MonitorChecker } from '../types';
import type { PageSpeedSkipReason } from '../../services/pagespeed.service';

const PAGE_SPEED_SKIP_LABELS: Record<PageSpeedSkipReason, string> = {
  disabled: 'Kapalı',
  no_api_key: 'API key gerekli',
  non_home: 'Ana sayfa dışı',
  api_error: 'API hatası',
};

const PAGE_SPEED_SKIP_DETAILS: Record<PageSpeedSkipReason, string> = {
  disabled: 'MONITOR_PAGESPEED_ENABLED=false',
  no_api_key: '.env dosyasına PAGESPEED_API_KEY ekleyin (Google Cloud > PageSpeed Insights API)',
  non_home: 'MONITOR_PAGESPEED_ALL_URLS=false iken yalnızca ana sayfa (/) ölçülür.',
  api_error: 'PageSpeed API yanıt vermedi; kota veya ağ hatası olabilir.',
};

export const performanceCheckers: MonitorChecker[] = [
  createChecker({
    id: 'performance.pagespeed',
    category: 'performance',
    title: 'Google PageSpeed (Lighthouse)',
    description: 'Google PageSpeed Insights API ile Lighthouse performans skoru (tüm landing URL’leri).',
    run(ctx) {
      if (!ctx.page.pageSpeed) {
        const reason = ctx.page.pageSpeedSkipReason ?? 'non_home';
        return {
          severity: 'SKIPPED',
          foundValue: PAGE_SPEED_SKIP_LABELS[reason],
          expectedValue: reason === 'non_home' ? 'Ana sayfa' : 'Yapılandırılmış',
          evidence: [
            { label: 'Durum', value: reason, kind: 'text' },
            { label: 'Not', value: PAGE_SPEED_SKIP_DETAILS[reason], kind: 'text' },
          ],
        };
      }

      const ps = ctx.page.pageSpeed;
      const score = ps.performance;
      return {
        severity: score >= 90 ? 'SUCCESS' : score >= 50 ? 'WARNING' : 'CRITICAL',
        foundValue: `${score}/100`,
        expectedValue: '≥ 90',
        evidence: [
          { label: 'Strateji', value: ps.strategy === 'mobile' ? 'Mobil' : 'Masaüstü', kind: 'text' },
          { label: 'Performans', value: `${ps.performance}/100`, kind: 'text' },
          { label: 'SEO', value: `${ps.seo}/100`, kind: 'text' },
          { label: 'Erişilebilirlik', value: `${ps.accessibility}/100`, kind: 'text' },
          { label: 'En İyi Uygulamalar', value: `${ps.bestPractices}/100`, kind: 'text' },
          ...(ps.lcp ? [{ label: 'LCP', value: ps.lcp, kind: 'text' as const }] : []),
          ...(ps.cls ? [{ label: 'CLS', value: ps.cls, kind: 'text' as const }] : []),
          ...(ps.tbt ? [{ label: 'TBT', value: ps.tbt, kind: 'text' as const }] : []),
          { label: 'Rapor', value: ps.reportUrl, kind: 'url' as const },
          { label: 'Kaynak', value: 'Google PageSpeed Insights API', kind: 'text' as const },
        ],
        recommendation:
          score >= 90
            ? undefined
            : 'pagespeed.web.dev raporundaki önerileri uygulayın (görsel, JS, cache optimizasyonu).',
      };
    },
  }),
  createChecker({
    id: 'performance.js_errors',
    category: 'performance',
    title: 'JavaScript Hataları',
    description: 'Playwright ile JS hata sayısı.',
    run(ctx) {
      const count = ctx.page.playwright?.jsErrorCount ?? 0;
      return {
        severity: count === 0 ? 'SUCCESS' : count < 3 ? 'WARNING' : 'CRITICAL',
        foundValue: String(count),
        expectedValue: '0',
        evidence: [{ label: 'JS hata', value: String(count), kind: 'text' }],
        recommendation: count ? 'Console hatalarını giderin.' : undefined,
      };
    },
  }),
  createChecker({
    id: 'performance.compression',
    category: 'performance',
    title: 'Sıkıştırma (Compression)',
    description: 'gzip/brotli yanıt sıkıştırması.',
    run(ctx) {
      const enc = ctx.page.performanceHints.compressionHint;
      return {
        severity: enc ? 'SUCCESS' : 'WARNING',
        foundValue: enc ?? 'Belirtilmemiş',
        expectedValue: 'gzip veya br',
        evidence: [{ label: 'Content-Encoding', value: enc ?? '—', kind: 'text' }],
        recommendation: enc ? undefined : 'Sunucuda gzip/brotli etkinleştirin.',
      };
    },
  }),
  createChecker({
    id: 'performance.cache',
    category: 'performance',
    title: 'Cache Header',
    description: 'Cache-Control header.',
    run(ctx) {
      const cache = ctx.page.performanceHints.cacheHint;
      return {
        severity: cache ? 'SUCCESS' : 'WARNING',
        foundValue: cache ?? 'Yok',
        expectedValue: 'public, max-age=...',
        evidence: [{ label: 'Cache-Control', value: cache ?? '—', kind: 'text' }],
      };
    },
  }),
  createChecker({
    id: 'performance.lazy_load',
    category: 'performance',
    title: 'Lazy Load Görseller',
    description: 'Görseller lazy loading kullanmalı.',
    run(ctx) {
      const { lazyLoadImages, images } = ctx.page.parsed;
      const ratio = images.length ? lazyLoadImages / images.length : 0;
      return {
        severity: ratio >= 0.3 || images.length === 0 ? 'SUCCESS' : 'WARNING',
        foundValue: `${lazyLoadImages}/${images.length}`,
        expectedValue: '≥ %30 lazy',
        evidence: [],
      };
    },
  }),
];

export const securityCheckers: MonitorChecker[] = [
  'hsts',
  'csp',
  'referrerPolicy',
  'xFrameOptions',
  'xContentTypeOptions',
  'permissionsPolicy',
].map((header) =>
  createChecker({
    id: `security.${header}`,
    category: 'security',
    title: header.toUpperCase(),
    description: `${header} güvenlik header.`,
    run(ctx) {
      const sec = ctx.page.security;
      const value =
        header === 'hsts'
          ? sec.hsts
          : header === 'csp'
            ? sec.csp
            : header === 'referrerPolicy'
              ? sec.referrerPolicy
              : header === 'xFrameOptions'
                ? sec.xFrameOptions
                : header === 'xContentTypeOptions'
                  ? sec.xContentTypeOptions
                  : sec.permissionsPolicy;
      return {
        severity: value ? 'SUCCESS' : 'WARNING',
        foundValue: value ?? 'Yok',
        expectedValue: 'Tanımlı',
        evidence: value ? [{ label: header, value, kind: 'text' }] : [],
      };
    },
  }),
);

export const securityMixedContentChecker = createChecker({
  id: 'security.mixed_content',
  category: 'security',
  title: 'Mixed Content',
  description: 'HTTPS sayfada HTTP kaynak olmamalı.',
  run(ctx) {
    return {
      severity: ctx.page.security.hasMixedContentHints ? 'WARNING' : 'SUCCESS',
      foundValue: ctx.page.security.hasMixedContentHints ? 'HTTP kaynak ipucu var' : 'Temiz',
      expectedValue: 'Mixed content yok',
      evidence: [],
      recommendation: ctx.page.security.hasMixedContentHints ? 'Tüm asset URL\'lerini HTTPS yapın.' : undefined,
    };
  },
});

export const securityCheckersAll: MonitorChecker[] = [...securityCheckers, securityMixedContentChecker];
