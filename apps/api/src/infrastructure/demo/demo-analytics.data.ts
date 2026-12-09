import { DEMO_GA4_ACCOUNT_ID, DEMO_GOOGLE_ADS_ACCOUNT_ID } from './demo-data.constants';

export function getDemoLandingPages() {
  const pages = [
    {
      pagePath: '/hizmetler',
      sessions: 4820,
      users: 3910,
      bounceRate: 38.2,
      avgEngagementTime: 142,
      scrollPercent: 68,
      ctaClicks: 312,
      whatsappClicks: 186,
      formSubmits: 94,
      phoneClicks: 52,
      conversions: 48,
      conversionRate: 1.0,
    },
    {
      pagePath: '/premium-paket',
      sessions: 2140,
      users: 1820,
      bounceRate: 41.5,
      avgEngagementTime: 118,
      scrollPercent: 61,
      ctaClicks: 148,
      whatsappClicks: 92,
      formSubmits: 38,
      phoneClicks: 28,
      conversions: 22,
      conversionRate: 1.03,
    },
    {
      pagePath: '/iletisim',
      sessions: 1680,
      users: 1420,
      bounceRate: 28.4,
      avgEngagementTime: 96,
      scrollPercent: 54,
      ctaClicks: 420,
      whatsappClicks: 210,
      formSubmits: 168,
      phoneClicks: 84,
      conversions: 62,
      conversionRate: 3.69,
    },
    {
      pagePath: '/blog/nasil-calisir',
      sessions: 920,
      users: 810,
      bounceRate: 52.1,
      avgEngagementTime: 184,
      scrollPercent: 72,
      ctaClicks: 64,
      whatsappClicks: 28,
      formSubmits: 18,
      phoneClicks: 12,
      conversions: 8,
      conversionRate: 0.87,
    },
    {
      pagePath: '/',
      sessions: 3560,
      users: 2980,
      bounceRate: 44.8,
      avgEngagementTime: 88,
      scrollPercent: 48,
      ctaClicks: 186,
      whatsappClicks: 74,
      formSubmits: 42,
      phoneClicks: 36,
      conversions: 18,
      conversionRate: 0.51,
    },
  ];

  return {
    pages,
    chart: {
      categories: pages.slice(0, 5).map((p) => p.pagePath.slice(0, 40)),
      sessions: pages.slice(0, 5).map((p) => p.sessions),
      conversions: pages.slice(0, 5).map((p) => p.conversions),
    },
    filters: {
      countries: ['TR', 'DE', 'GB'],
      campaigns: ['marka-tr-search', 'premium-paket', 'remarketing-sepet'],
      devices: ['mobile', 'desktop', 'tablet'],
    },
  };
}

export function getDemoFunnel() {
  const stages = [
    { name: 'Impression', value: 285600 },
    { name: 'Click', value: 12450 },
    { name: 'Landing Page', value: 11280 },
    { name: 'CTA Click', value: 1130 },
    { name: 'WhatsApp', value: 590 },
    { name: 'Lead', value: 312 },
    { name: 'Offer', value: 38 },
    { name: 'Sale', value: 11 },
  ];

  const funnel = stages.map((stage, index) => {
    const prev = index === 0 ? stage.value : stages[index - 1].value;
    const dropOff = prev > 0 ? ((prev - stage.value) / prev) * 100 : 0;
    const percentOfTop = stages[0].value > 0 ? (stage.value / stages[0].value) * 100 : 0;
    return {
      ...stage,
      percentOfTop,
      dropOffRate: index === 0 ? 0 : dropOff,
    };
  });

  return { funnel };
}

export function getDemoKeywords() {
  const keywords = [
    { id: 'demo-kw-1', keyword: 'web tasarım fiyatları istanbul', matchType: 'PHRASE', clicks: 842, ctr: 6.2, cpc: 4.12, spend: 3469, conversions: 12, cpa: 289.08, qualityScore: 8 },
    { id: 'demo-kw-2', keyword: 'kurumsal web sitesi', matchType: 'BROAD', clicks: 620, ctr: 5.4, cpc: 3.88, spend: 2405, conversions: 9, cpa: 267.22, qualityScore: 7 },
    { id: 'demo-kw-3', keyword: 'e-ticaret sitesi', matchType: 'EXACT', clicks: 410, ctr: 7.1, cpc: 5.24, spend: 2148, conversions: 8, cpa: 268.5, qualityScore: 9 },
    { id: 'demo-kw-4', keyword: 'seo hizmeti', matchType: 'PHRASE', clicks: 288, ctr: 4.8, cpc: 6.42, spend: 1849, conversions: 5, cpa: 369.8, qualityScore: 6 },
    { id: 'demo-kw-5', keyword: 'web ajansı kadıköy', matchType: 'EXACT', clicks: 196, ctr: 8.2, cpc: 2.94, spend: 576, conversions: 4, cpa: 144, qualityScore: 8 },
    { id: 'demo-kw-6', keyword: 'logo tasarım fiyat', matchType: 'PHRASE', clicks: 152, ctr: 5.1, cpc: 3.62, spend: 550, conversions: 3, cpa: 183.33, qualityScore: 7 },
  ];

  return { keywords };
}

export function getDemoUtm() {
  const rows = [
    { utmSource: 'google', utmMedium: 'cpc', utmCampaign: 'marka-tr-search', utmContent: 'headline-a', utmTerm: 'web tasarım fiyatları', gclid: 'CjwKCAjw_demo_001', sessions: 4820, users: 3910, conversions: 48, cost: 18420, clicks: 842, ctr: 5.8, cpc: 3.88 },
    { utmSource: 'google', utmMedium: 'cpc', utmCampaign: 'premium-paket', utmContent: 'carousel-1', utmTerm: 'e-ticaret paketi', gclid: 'CjwKCAjw_demo_002', sessions: 2140, users: 1820, conversions: 22, cost: 8200, clicks: 410, ctr: 6.1, cpc: 4.12 },
    { utmSource: 'facebook', utmMedium: 'paid_social', utmCampaign: 'meta-leads-q2', utmContent: 'video-15s', utmTerm: null, gclid: null, sessions: 980, users: 860, conversions: 14, cost: 4200, clicks: 186, ctr: 3.2, cpc: 2.8 },
    { utmSource: 'google', utmMedium: 'organic', utmCampaign: '(organic)', utmContent: null, utmTerm: null, gclid: null, sessions: 1680, users: 1420, conversions: 18, cost: 0, clicks: 0, ctr: 0, cpc: 0 },
    { utmSource: '(direct)', utmMedium: '(none)', utmCampaign: '(direct)', utmContent: null, utmTerm: null, gclid: null, sessions: 620, users: 580, conversions: 8, cost: 0, clicks: 0, ctr: 0, cpc: 0 },
  ];

  return {
    rows,
    chart: {
      categories: rows.slice(0, 5).map((r) => r.utmCampaign ?? r.utmSource),
      sessions: rows.slice(0, 5).map((r) => r.sessions),
      conversions: rows.slice(0, 5).map((r) => r.conversions),
    },
  };
}

export function getDemoDeviceMetrics() {
  const devices = [
    { device: 'mobile', spend: 28420, ctr: 5.2, cpa: 268, conversions: 106, sessions: 8420, bounceRate: 44.2 },
    { device: 'desktop', spend: 16280, ctr: 4.1, cpa: 312, conversions: 52, sessions: 4180, bounceRate: 38.6 },
    { device: 'tablet', spend: 3550, ctr: 3.8, cpa: 355, conversions: 10, sessions: 920, bounceRate: 41.1 },
  ];

  return {
    devices,
    chart: {
      categories: devices.map((d) => d.device),
      spend: devices.map((d) => d.spend),
      conversions: devices.map((d) => d.conversions),
    },
  };
}

export function getDemoCountryMetrics() {
  const countries = [
    { countryCode: 'TR', countryName: 'Türkiye', spend: 38200, ctr: 5.4, clicks: 9840, conversions: 142, sessions: 11200, revenue: 186400 },
    { countryCode: 'DE', countryName: 'Almanya', spend: 6200, ctr: 3.8, clicks: 820, conversions: 18, sessions: 1420, revenue: 42000 },
    { countryCode: 'GB', countryName: 'Birleşik Krallık', spend: 3850, ctr: 3.2, clicks: 420, conversions: 8, sessions: 680, revenue: 18600 },
  ];

  return {
    countries,
    topCountries: countries.slice(0, 3),
    chart: {
      categories: countries.map((c) => c.countryCode),
      spend: countries.map((c) => c.spend),
      conversions: countries.map((c) => c.conversions),
    },
  };
}

export function getDemoHourlyMetrics() {
  const hourly = Array.from({ length: 24 }, (_, hour) => {
    const peak = hour >= 10 && hour <= 14 ? 1.8 : hour >= 18 && hour <= 21 ? 1.4 : 0.6;
    return {
      hour,
      spend: Math.round(420 * peak),
      clicks: Math.round(52 * peak),
      ctr: 4.2 + (peak - 0.6) * 1.2,
      conversions: Math.round(2.4 * peak),
    };
  });

  const heatmap = Array.from({ length: 7 }, (_, dayIndex) =>
    Array.from({ length: 24 }, (_, hour) => ({
      day: dayIndex,
      hour,
      value: Math.round((hour >= 10 && hour <= 14 ? 80 : 30) + dayIndex * 4 + (hour % 3) * 8),
    })),
  ).flat();

  return { hourly, heatmap };
}

export function getDemoGa4TrafficSources() {
  return {
    sources: [
      { source: 'google / cpc', sessions: 4820, users: 3910, conversions: 48 },
      { source: 'google / organic', sessions: 1680, users: 1420, conversions: 18 },
      { source: 'facebook / paid_social', sessions: 980, users: 860, conversions: 14 },
      { source: '(direct) / (none)', sessions: 620, users: 580, conversions: 8 },
      { source: 'instagram / social', sessions: 420, users: 380, conversions: 6 },
    ],
  };
}

export function getDemoConnectedAccountIds() {
  return { ga4: DEMO_GA4_ACCOUNT_ID, googleAds: DEMO_GOOGLE_ADS_ACCOUNT_ID };
}
