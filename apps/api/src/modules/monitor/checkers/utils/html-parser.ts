import type { FormAnalysis, ImageAnalysis, ParsedHtml } from '../types';

function matchOne(html: string, pattern: RegExp): string | undefined {
  const m = html.match(pattern);
  return m?.[1]?.trim();
}

function matchAll(html: string, pattern: RegExp): string[] {
  return [...html.matchAll(pattern)].map((m) => m[1]?.trim()).filter(Boolean) as string[];
}

function stripTags(value: string): string {
  return value.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

const CTA_PATTERNS = [
  'ara',
  'randevu al',
  'teklif al',
  'whatsapp',
  'iletişim',
  'şimdi ara',
  'hemen ara',
  'book now',
  'contact',
  'call now',
  'get quote',
];

export function parseHtmlDocument(html: string): ParsedHtml {
  const titleRaw = matchOne(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleRaw ? stripTags(titleRaw) : undefined;
  const metaDescription = matchOne(
    html,
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i,
  ) ?? matchOne(html, /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const canonical =
    matchOne(html, /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ??
    matchOne(html, /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  const metaRobots =
    matchOne(html, /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']*)["']/i) ??
    matchOne(html, /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']robots["']/i);
  const viewport =
    matchOne(html, /<meta[^>]+name=["']viewport["'][^>]+content=["']([^"']*)["']/i) ??
    matchOne(html, /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']viewport["']/i);
  const charset =
    matchOne(html, /<meta[^>]+charset=["']([^"']+)["']/i) ??
    matchOne(html, /<meta[^>]+content=["']text\/html;\s*charset=([^"']+)["']/i);
  const language = matchOne(html, /<html[^>]+lang=["']([^"']+)["']/i);

  const h1Texts = matchAll(html, /<h1[^>]*>([\s\S]*?)<\/h1>/gi).map(stripTags).filter(Boolean);
  const h2Count = (html.match(/<h2[\s>]/gi) ?? []).length;

  const lowerHtml = html.toLowerCase();
  const textContent = stripTags(html).toLowerCase();

  const forms: FormAnalysis[] = [];
  for (const formMatch of html.matchAll(/<form\b([\s\S]*?)>([\s\S]*?)<\/form>/gi)) {
    const attrs = formMatch[1] ?? '';
    const body = formMatch[2] ?? '';
    forms.push({
      action: matchOne(attrs, /action=["']([^"']*)["']/i),
      method: (matchOne(attrs, /method=["']([^"']*)["']/i) ?? 'get').toLowerCase(),
      inputCount: (body.match(/<(input|textarea|select)\b/gi) ?? []).length,
      hasSubmit: /type=["']submit["']|<button\b/i.test(body),
      requiredCount: (body.match(/\srequired(\s|=|>|$)/gi) ?? []).length,
      hasAjaxHint: /fetch\s*\(|XMLHttpRequest|axios\.|\.ajax\s*\(/i.test(body),
    });
  }

  const telLinks = matchAll(html, /href=["']tel:([^"']+)["']/gi);
  const mailtoLinks = matchAll(html, /href=["']mailto:([^"']+)["']/gi);
  const whatsappLinks = [
    ...matchAll(html, /href=["'](https?:\/\/(?:wa\.me|api\.whatsapp\.com)[^"']*)["']/gi),
    ...matchAll(html, /href=["'](whatsapp:\/\/[^"']*)["']/gi),
  ];

  const socialLinks: Record<string, string[]> = {
    instagram: matchAll(html, /href=["'](https?:\/\/(?:www\.)?instagram\.com[^"']*)["']/gi),
    facebook: matchAll(html, /href=["'](https?:\/\/(?:www\.)?facebook\.com[^"']*)["']/gi),
    youtube: matchAll(html, /href=["'](https?:\/\/(?:www\.)?youtube\.com[^"']*)["']/gi),
    tiktok: matchAll(html, /href=["'](https?:\/\/(?:www\.)?tiktok\.com[^"']*)["']/gi),
    linkedin: matchAll(html, /href=["'](https?:\/\/(?:www\.)?linkedin\.com[^"']*)["']/gi),
  };

  const images: ImageAnalysis[] = [];
  for (const imgMatch of html.matchAll(/<img\b([^>]*?)>/gi)) {
    const attrs = imgMatch[1] ?? '';
    const src = matchOne(attrs, /(?:data-src|src)=["']([^"']+)["']/i) ?? '';
    if (!src) continue;
    const alt = matchOne(attrs, /alt=["']([^"']*)["']/i);
    const loading = matchOne(attrs, /loading=["']([^"']*)["']/i);
    const isWebp = /\.webp(\?|$)/i.test(src);
    const estimatedLarge = /width=["'](?:1[0-9]{3,}|[2-9][0-9]{3,})/i.test(attrs);
    images.push({ src, alt, loading, isWebp, estimatedLarge });
  }

  const openGraph: Record<string, string> = {};
  for (const og of html.matchAll(/<meta[^>]+property=["']og:([^"']+)["'][^>]+content=["']([^"']*)["']/gi)) {
    openGraph[og[1]] = og[2];
  }

  const twitterCard: Record<string, string> = {};
  for (const tw of html.matchAll(/<meta[^>]+name=["']twitter:([^"']+)["'][^>]+content=["']([^"']*)["']/gi)) {
    twitterCard[tw[1]] = tw[2];
  }

  const hreflang = matchAll(html, /<link[^>]+rel=["']alternate["'][^>]+hreflang=["']([^"']+)["']/gi);
  const jsonLdBlocks = matchAll(html, /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  const jsonLdTypes: string[] = [];
  for (const block of jsonLdBlocks) {
    const types = [...block.matchAll(/"@type"\s*:\s*"([^"]+)"/gi)].map((m) => m[1]);
    jsonLdTypes.push(...types);
  }

  const ctaMatches = CTA_PATTERNS.filter((p) => textContent.includes(p));

  return {
    title,
    titleLength: title?.length ?? 0,
    metaDescription,
    metaDescriptionLength: metaDescription?.length ?? 0,
    canonical,
    metaRobots,
    viewport,
    charset,
    language,
    h1Texts,
    h2Count,
    hasGTM: /googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]+/i.test(html),
    hasGA4: /G-[A-Z0-9]+|gtag\s*\(\s*['"]config['"]\s*,\s*['"]G-/i.test(html),
    hasAdsConversion:
      /googleads\.g\.doubleclick\.net|gtag\s*\(\s*['"]event['"]\s*,\s*['"]conversion|AW-[0-9]+|gtag\/js\?id=AW-|gtag\/js\?id=GT-/i.test(
        html,
      ),
    hasGtag: /googletagmanager\.com\/gtag|gtag\s*\(/i.test(html),
    hasGTTag: /gtag\/js\?id=GT-|GT-[A-Z0-9]+/i.test(html),
    hasConsentMode: /gtag\s*\(\s*['"]consent['"]|google_consent_mode|Cookiebot|onAccept|cookie-consent/i.test(html),
    hasEnhancedConversion: /enhanced_conversion|enhanced_conversions|user_data/i.test(html),
    hasConversionLinker: /conversion_linker|conversionlinker/i.test(html),
    hasGscVerification: /google-site-verification/i.test(html),
    hasMetaPixel: /connect\.facebook\.net\/.*fbevents|fbq\s*\(/i.test(html),
    hasTikTokPixel: /analytics\.tiktok\.com|ttq\.load/i.test(html),
    hasLinkedInInsight: /snap\.licdn\.com|_linkedin_partner_id/i.test(html),
    hasClarity: /clarity\.ms\/tag|window\.clarity/i.test(html),
    hasHotjar: /static\.hotjar\.com|hj\s*\(/i.test(html),
    hasPinterest: /pintrk\s*\(|s\.pinimg\.com/i.test(html),
    forms,
    ctaMatches,
    telLinks,
    mailtoLinks,
    whatsappLinks,
    socialLinks,
    images,
    openGraph,
    twitterCard,
    hreflang,
    jsonLdBlocks,
    jsonLdTypes,
    lazyLoadImages: images.filter((i) => i.loading === 'lazy').length,
    noAltImages: images.filter((i) => !i.alt || !i.alt.trim()).length,
    webpImages: images.filter((i) => i.isWebp).length,
    largeImages: images.filter((i) => i.estimatedLarge).length,
    hasMobileViewport: Boolean(viewport && /width=device-width/i.test(viewport)),
    fontSizeIssues: /font-size:\s*1[0-2]px/i.test(html),
  };
}

export function extractRootDomain(hostname: string): string {
  const host = hostname.replace(/^www\./, '');
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  return parts.slice(-2).join('.');
}

export function isAdSubdomain(hostname: string): boolean {
  return /^(adv|ads|lp|landing)\./i.test(hostname);
}
