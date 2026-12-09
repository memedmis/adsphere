import { createChecker } from '../base/create-checker';
import type { MonitorChecker } from '../types';

function tagChecker(
  id: string,
  title: string,
  description: string,
  detect: (ctx: import('../types').CheckerContext) => boolean,
  critical = false,
): MonitorChecker {
  return createChecker({
    id: `google_tags.${id}`,
    category: 'google_tags',
    title,
    description,
    run(ctx) {
      const found = detect(ctx);
      return {
        severity: found ? 'SUCCESS' : critical ? 'CRITICAL' : 'WARNING',
        foundValue: found ? 'Tespit edildi' : 'Bulunamadı',
        expectedValue: 'Mevcut',
        evidence: [{ label: 'HTML taraması', value: found ? 'Evet' : 'Hayır', kind: 'bool' }],
        recommendation: found ? undefined : `${title} kurulumunu tamamlayın.`,
      };
    },
  });
}

export const googleTagsCheckers: MonitorChecker[] = [
  tagChecker('gtm', 'Google Tag Manager', 'GTM container yüklü olmalı.', (ctx) => ctx.page.parsed.hasGTM, true),
  tagChecker('ga4', 'Google Analytics 4', 'GA4 measurement ID olmalı.', (ctx) => ctx.page.parsed.hasGA4, true),
  tagChecker('ads', 'Google Ads Etiketi', 'AW-/GT- veya conversion etiketi.', (ctx) => ctx.page.parsed.hasAdsConversion),
  tagChecker('consent', 'Consent Mode', 'Consent Mode sinyali.', (ctx) => ctx.page.parsed.hasConsentMode),
  tagChecker('enhanced', 'Enhanced Conversion', 'Enhanced conversion sinyali.', (ctx) => ctx.page.parsed.hasEnhancedConversion),
  tagChecker('gsc', 'Search Console Doğrulama', 'google-site-verification meta.', (ctx) => ctx.page.parsed.hasGscVerification),
  tagChecker('linker', 'Conversion Linker', 'Conversion linker sinyali.', (ctx) => ctx.page.parsed.hasConversionLinker),
  tagChecker('gt_tag', 'Google Tag (GT-)', 'GT- etiketi.', (ctx) => ctx.page.parsed.hasGTTag),
  tagChecker('gtag_js', 'gtag.js', 'gtag.js script.', (ctx) => ctx.page.parsed.hasGtag),
];

function marketingTag(id: string, title: string, detect: (ctx: import('../types').CheckerContext) => boolean): MonitorChecker {
  return createChecker({
    id: `marketing_tags.${id}`,
    category: 'marketing_tags',
    title,
    description: `${title} piksel/script tespiti.`,
    run(ctx) {
      const found = detect(ctx);
      return {
        severity: found ? 'SUCCESS' : 'WARNING',
        foundValue: found ? 'Tespit edildi' : 'Bulunamadı',
        expectedValue: 'Opsiyonel',
        evidence: [{ label: 'Tespit', value: found ? 'Evet' : 'Hayır', kind: 'bool' }],
      };
    },
  });
}

export const marketingTagsCheckers: MonitorChecker[] = [
  marketingTag('meta_pixel', 'Meta Pixel', (ctx) => ctx.page.parsed.hasMetaPixel),
  marketingTag('tiktok', 'TikTok Pixel', (ctx) => ctx.page.parsed.hasTikTokPixel),
  marketingTag('linkedin', 'LinkedIn Insight', (ctx) => ctx.page.parsed.hasLinkedInInsight),
  marketingTag('clarity', 'Microsoft Clarity', (ctx) => ctx.page.parsed.hasClarity),
  marketingTag('hotjar', 'Hotjar', (ctx) => ctx.page.parsed.hasHotjar),
  marketingTag('pinterest', 'Pinterest Tag', (ctx) => ctx.page.parsed.hasPinterest),
];
