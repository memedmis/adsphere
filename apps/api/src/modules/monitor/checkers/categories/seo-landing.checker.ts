import { createChecker } from '../base/create-checker';
import type { MonitorChecker } from '../types';

const SCHEMA_TYPES = ['Organization', 'LocalBusiness', 'ProfessionalService', 'Corporation'];

export const seoCheckers: MonitorChecker[] = [
  createChecker({
    id: 'seo.opengraph',
    category: 'seo',
    title: 'OpenGraph Etiketleri',
    description: 'og:title, og:description vb.',
    run(ctx) {
      const keys = Object.keys(ctx.page.parsed.openGraph);
      return {
        severity: keys.length >= 2 ? 'SUCCESS' : keys.length ? 'WARNING' : 'WARNING',
        foundValue: keys.join(', ') || 'Yok',
        expectedValue: 'og:title, og:description, og:image',
        evidence: keys.map((k) => ({ label: k, value: ctx.page.parsed.openGraph[k], kind: 'text' as const })),
      };
    },
  }),
  createChecker({
    id: 'seo.twitter_card',
    category: 'seo',
    title: 'Twitter Card',
    description: 'twitter:card meta etiketleri.',
    run(ctx) {
      const keys = Object.keys(ctx.page.parsed.twitterCard);
      return {
        severity: keys.length ? 'SUCCESS' : 'WARNING',
        foundValue: keys.join(', ') || 'Yok',
        expectedValue: 'twitter:card',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'seo.hreflang',
    category: 'seo',
    title: 'hreflang',
    description: 'Çok dilli siteler için hreflang.',
    run(ctx) {
      const langs = ctx.page.parsed.hreflang;
      return {
        severity: langs.length ? 'SUCCESS' : 'SUCCESS',
        foundValue: langs.length ? langs.join(', ') : 'Yok (tek dil OK)',
        expectedValue: 'Opsiyonel',
        evidence: langs.map((l) => ({ label: 'hreflang', value: l, kind: 'text' as const })),
      };
    },
  }),
  createChecker({
    id: 'seo.json_ld',
    category: 'seo',
    title: 'JSON-LD Structured Data',
    description: 'Schema.org JSON-LD blokları.',
    run(ctx) {
      const count = ctx.page.parsed.jsonLdBlocks.length;
      return {
        severity: count > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: `${count} blok`,
        expectedValue: '≥ 1',
        evidence: ctx.page.parsed.jsonLdTypes.map((t) => ({ label: '@type', value: t, kind: 'text' as const })),
        recommendation: count ? undefined : 'LocalBusiness veya Organization schema ekleyin.',
      };
    },
  }),
  ...SCHEMA_TYPES.map((type) =>
    createChecker({
      id: `seo.schema_${type.toLowerCase()}`,
      category: 'seo',
      title: `Schema — ${type}`,
      description: `${type} structured data.`,
      run(ctx) {
        const found = ctx.page.parsed.jsonLdTypes.some((t) => t.toLowerCase() === type.toLowerCase());
        return {
          severity: found ? 'SUCCESS' : 'WARNING',
          foundValue: found ? 'Var' : 'Yok',
          expectedValue: 'Yerel işletme siteleri için önerilir',
          evidence: [],
        };
      },
    }),
  ),
];

export const imageCheckers: MonitorChecker[] = [
  createChecker({
    id: 'images.total',
    category: 'images',
    title: 'Toplam Görsel',
    description: 'Sayfadaki img etiketleri.',
    run(ctx) {
      const count = ctx.page.parsed.images.length;
      return {
        severity: 'SUCCESS',
        foundValue: String(count),
        expectedValue: '—',
        evidence: [{ label: 'Görsel sayısı', value: String(count), kind: 'text' }],
      };
    },
  }),
  createChecker({
    id: 'images.alt_missing',
    category: 'images',
    title: 'ALT Eksik Görseller',
    description: 'Tüm görsellerde alt attribute olmalı.',
    run(ctx) {
      const missing = ctx.page.parsed.noAltImages;
      return {
        severity: missing === 0 ? 'SUCCESS' : missing <= 2 ? 'WARNING' : 'CRITICAL',
        foundValue: `${missing} görsel`,
        expectedValue: '0',
        evidence: [],
        recommendation: missing ? 'Görsellere açıklayıcı alt metin ekleyin.' : undefined,
      };
    },
  }),
  createChecker({
    id: 'images.webp',
    category: 'images',
    title: 'WebP Kullanımı',
    description: 'Modern görsel formatı.',
    run(ctx) {
      const { webpImages, images } = ctx.page.parsed;
      return {
        severity: webpImages > 0 ? 'SUCCESS' : 'WARNING',
        foundValue: `${webpImages}/${images.length} WebP`,
        expectedValue: 'WebP veya AVIF önerilir',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'images.large',
    category: 'images',
    title: 'Büyük Görseller',
    description: 'Aşırı geniş görseller performansı düşürür.',
    run(ctx) {
      const large = ctx.page.parsed.largeImages;
      return {
        severity: large === 0 ? 'SUCCESS' : 'WARNING',
        foundValue: `${large} büyük görsel ipucu`,
        expectedValue: '0',
        evidence: [],
        recommendation: large ? 'Görselleri sıkıştırın ve responsive src kullanın.' : undefined,
      };
    },
  }),
];

export const mobileCheckers: MonitorChecker[] = [
  createChecker({
    id: 'mobile.viewport',
    category: 'mobile',
    title: 'Mobil Viewport',
    description: 'Responsive viewport ayarı.',
    run(ctx) {
      return {
        severity: ctx.page.parsed.hasMobileViewport ? 'SUCCESS' : 'CRITICAL',
        foundValue: ctx.page.parsed.viewport ?? 'Yok',
        expectedValue: 'width=device-width',
        evidence: [],
        recommendation: ctx.page.parsed.hasMobileViewport ? undefined : 'Viewport meta ekleyin.',
      };
    },
  }),
  createChecker({
    id: 'mobile.cta',
    category: 'mobile',
    title: 'Mobil CTA',
    description: 'CTA metinleri mobilde de görünür olmalı.',
    run(ctx) {
      const hasCta = ctx.page.parsed.ctaMatches.length > 0;
      return {
        severity: hasCta ? 'SUCCESS' : 'WARNING',
        foundValue: hasCta ? ctx.page.parsed.ctaMatches.join(', ') : 'CTA yok',
        expectedValue: 'Belirgin CTA',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'mobile.font_size',
    category: 'mobile',
    title: 'Font Boyutu',
    description: 'Çok küçük font mobil okunabilirliği düşürür.',
    run(ctx) {
      return {
        severity: ctx.page.parsed.fontSizeIssues ? 'WARNING' : 'SUCCESS',
        foundValue: ctx.page.parsed.fontSizeIssues ? 'Küçük font ipucu' : 'OK',
        expectedValue: '≥ 14px body',
        evidence: [],
      };
    },
  }),
];

export const landingHealthCheckers: MonitorChecker[] = [
  createChecker({
    id: 'landing.not_404',
    category: 'landing_health',
    title: 'Landing 404 Değil',
    description: 'Reklam landing page 404 dönmemeli.',
    run(ctx) {
      const is404 = ctx.page.httpCode === 404;
      return {
        severity: is404 ? 'CRITICAL' : 'SUCCESS',
        foundValue: String(ctx.page.httpCode),
        expectedValue: '≠ 404',
        evidence: [{ label: 'URL', value: ctx.page.finalUrl, kind: 'url' }],
      };
    },
  }),
  createChecker({
    id: 'landing.robots_ok',
    category: 'landing_health',
    title: 'Robots Engeli Yok',
    description: 'Landing robots tarafından engellenmemeli.',
    run(ctx) {
      const blocked = ctx.page.robots.fullSiteBlocked || ctx.page.robots.pathBlocked;
      return {
        severity: blocked ? 'CRITICAL' : 'SUCCESS',
        foundValue: blocked ? 'Engelli' : 'Engelsiz',
        expectedValue: 'Engelsiz',
        evidence: ctx.page.robots.snippet
          ? [{ label: 'robots.txt', value: ctx.page.robots.snippet.slice(0, 300), kind: 'code' }]
          : [],
      };
    },
  }),
  createChecker({
    id: 'landing.index_ok',
    category: 'landing_health',
    title: 'Index Engeli Yok',
    description: 'noindex olmamalı.',
    run(ctx) {
      const noindex = ctx.page.parsed.metaRobots?.toLowerCase().includes('noindex');
      return {
        severity: noindex ? 'CRITICAL' : 'SUCCESS',
        foundValue: ctx.page.parsed.metaRobots ?? '—',
        expectedValue: 'index',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'landing.phone_visible',
    category: 'landing_health',
    title: 'Telefon Görünür',
    description: 'Telefon numarası erişilebilir olmalı.',
    run(ctx) {
      const ok = ctx.page.parsed.telLinks.length > 0;
      return { severity: ok ? 'SUCCESS' : 'WARNING', foundValue: ok ? 'Var' : 'Yok', expectedValue: 'tel: link', evidence: [] };
    },
  }),
  createChecker({
    id: 'landing.cta_visible',
    category: 'landing_health',
    title: 'CTA Görünür',
    description: 'Dönüşüm CTA mevcut olmalı.',
    run(ctx) {
      const ok = ctx.page.parsed.ctaMatches.length > 0;
      return { severity: ok ? 'SUCCESS' : 'WARNING', foundValue: ok ? 'Var' : 'Yok', expectedValue: 'CTA', evidence: [] };
    },
  }),
  createChecker({
    id: 'landing.form_visible',
    category: 'landing_health',
    title: 'Form Mevcut',
    description: 'Lead formu olmalı.',
    run(ctx) {
      const ok = ctx.page.parsed.forms.length > 0;
      return { severity: ok ? 'SUCCESS' : 'WARNING', foundValue: ok ? 'Var' : 'Yok', expectedValue: 'Form', evidence: [] };
    },
  }),
  createChecker({
    id: 'landing.whatsapp_visible',
    category: 'landing_health',
    title: 'WhatsApp Mevcut',
    description: 'WhatsApp iletişim kanalı.',
    run(ctx) {
      const ok = ctx.page.parsed.whatsappLinks.length > 0;
      return { severity: ok ? 'SUCCESS' : 'WARNING', foundValue: ok ? 'Var' : 'Yok', expectedValue: 'wa.me', evidence: [] };
    },
  }),
  createChecker({
    id: 'landing.gtm_required',
    category: 'landing_health',
    title: 'GTM Zorunlu',
    description: 'Reklam landing GTM içermeli.',
    run(ctx) {
      return {
        severity: ctx.page.parsed.hasGTM ? 'SUCCESS' : 'CRITICAL',
        foundValue: ctx.page.parsed.hasGTM ? 'Var' : 'Yok',
        expectedValue: 'GTM',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'landing.ga4_required',
    category: 'landing_health',
    title: 'GA4 Zorunlu',
    description: 'GA4 etiketi olmalı.',
    run(ctx) {
      return {
        severity: ctx.page.parsed.hasGA4 ? 'SUCCESS' : 'WARNING',
        foundValue: ctx.page.parsed.hasGA4 ? 'Var' : 'Yok',
        expectedValue: 'GA4',
        evidence: [],
      };
    },
  }),
  createChecker({
    id: 'landing.ads_tag',
    category: 'landing_health',
    title: 'Ads Etiketi',
    description: 'Google Ads hesabı bağlıysa dönüşüm etiketi kontrol edilir.',
    run(ctx) {
      if (!ctx.adsAccountConnected) {
        return {
          severity: 'SKIPPED',
          description: 'Google Ads hesabı bağlı olmadığı için bu kontrol gerçekleştirilemedi.',
          foundValue: 'Kontrol edilmedi',
          expectedValue: '—',
          evidence: [{ label: 'Durum', value: 'Google Ads bağlı değil', kind: 'text' }],
          recommendation: 'Entegrasyonlar sayfasından Google Ads hesabını bağlayın.',
        };
      }
      const found =
        ctx.page.parsed.hasAdsConversion ||
        Boolean(ctx.page.playwright?.conversionRequestSent);
      return {
        severity: found ? 'SUCCESS' : 'WARNING',
        foundValue: found ? 'Tespit edildi' : 'Bulunamadı',
        expectedValue: 'Ads conversion',
        evidence: [
          {
            label: 'Playwright ağ isteği',
            value: ctx.page.playwright?.conversionRequestSent ? 'Evet' : 'Hayır',
            kind: 'bool',
          },
        ],
      };
    },
  }),
  createChecker({
    id: 'landing.consent_mode',
    category: 'landing_health',
    title: 'Consent Mode',
    description: 'GDPR/KVKK consent mode.',
    run(ctx) {
      return {
        severity: ctx.page.parsed.hasConsentMode ? 'SUCCESS' : 'WARNING',
        foundValue: ctx.page.parsed.hasConsentMode ? 'Aktif' : 'Pasif',
        expectedValue: 'Aktif',
        evidence: [],
      };
    },
  }),
];

export const googleAdsCheckers: MonitorChecker[] = [
  'conversion',
  'enhanced_conversion',
  'campaign_url',
  'final_url',
  'conversion_event',
].map((check) =>
  createChecker({
    id: `google_ads.${check}`,
    category: 'google_ads',
    title: `Google Ads — ${check.replace(/_/g, ' ')}`,
    description: 'Google Ads API üzerinden doğrulama.',
    run(ctx) {
      if (!ctx.adsAccountConnected) {
        return {
          severity: 'SKIPPED',
          description: 'Google Ads hesabı bağlı olmadığı için bu kontrol gerçekleştirilemedi.',
          foundValue: 'Kontrol edilmedi',
          expectedValue: '—',
          evidence: [{ label: 'Durum', value: 'Google Ads bağlı değil', kind: 'text' }],
          recommendation: 'Entegrasyonlar → Google Ads hesabını bağlayın.',
        };
      }
      return {
        severity: 'WARNING',
        foundValue: 'Manuel Ads panel kontrolü önerilir',
        expectedValue: 'API sync gerekli',
        evidence: [{ label: 'Not', value: 'Hesap bağlı — detay sync yakında', kind: 'text' }],
      };
    },
  }),
);
