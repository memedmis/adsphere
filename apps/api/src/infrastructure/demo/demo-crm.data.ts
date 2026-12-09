import {
  EventSource,
  MarketingEventType,
  MatchConfidenceBand,
  MatchDecisionOutcome,
  MatchEntityType,
  MatchSignalKind,
  QuoteStatus,
  TimelineEntryKind,
} from '@prisma/client';

const DEMO_SITE = 'https://demo.example.com';

function daysAgo(days: number, hours = 12): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hours, 0, 0, 0);
  return d;
}

function marketingTouch(
  overrides: Partial<{
    occurredAt: Date;
    channel: string;
    source: EventSource;
    utmSource: string;
    utmMedium: string;
    utmCampaign: string;
    utmTerm: string;
    landingUrl: string;
    gclid: string;
  }> = {},
) {
  return {
    occurredAt: overrides.occurredAt ?? daysAgo(10),
    channel: overrides.channel ?? 'Google Ads',
    source: overrides.source ?? EventSource.GTM,
    utmSource: overrides.utmSource ?? 'google',
    utmMedium: overrides.utmMedium ?? 'cpc',
    utmCampaign: overrides.utmCampaign ?? 'marka-tr-search',
    utmTerm: overrides.utmTerm,
    landingUrl: overrides.landingUrl ?? `${DEMO_SITE}/hizmetler`,
    gclid: overrides.gclid ?? 'CjwKCAjw_demo_gclid_001',
    touchType: 'marketing' as const,
  };
}

export function getDemoPersonAttribution(
  personId: string,
  person?: {
    displayName?: string | null;
    primaryPhone?: string | null;
    totalQuoteAmount?: number;
    totalPaidAmount?: number;
  },
) {
  const quoteAt = daysAgo(1, 18);
  const firstAt = daysAgo(12, 9);
  const midAt = daysAgo(8, 14);
  const lastAt = daysAgo(2, 11);

  const firstTouch = marketingTouch({
    occurredAt: firstAt,
    landingUrl: `${DEMO_SITE}/hizmetler?utm_source=google&utm_medium=cpc&utm_campaign=marka-tr-search`,
    utmCampaign: 'marka-tr-search',
    utmTerm: 'web tasarım fiyatları',
  });

  const lastBeforeQuote = marketingTouch({
    occurredAt: daysAgo(1, 16),
    channel: 'Google Ads',
    utmCampaign: 'marka-tr-search',
    landingUrl: `${DEMO_SITE}/hizmetler`,
  });

  const lastTouch = marketingTouch({
    occurredAt: lastAt,
    channel: 'Organik Arama',
    source: EventSource.GA4,
    utmSource: 'google',
    utmMedium: 'organic',
    utmCampaign: undefined,
    landingUrl: `${DEMO_SITE}/blog/nasil-calisir`,
    gclid: undefined,
  });

  const quoteCount = person?.totalQuoteAmount ? 1 : 1;
  const paidTotal = person?.totalPaidAmount ?? 0;

  return {
    personId,
    attributionReadModel: 'touchpoint' as const,
    firstTouch,
    firstTouchReadModel: 'canonical_person' as const,
    lastTouchBeforeQuote: lastBeforeQuote,
    lastTouchBeforePayment: paidTotal > 0 ? lastBeforeQuote : null,
    lastTouch,
    channelPath: ['Google Ads', 'Organik Arama', 'Direct'],
    touchCount: 5,
    quoteCount,
    approvedQuoteCount: 0,
    paymentCount: paidTotal > 0 ? 1 : 0,
    paidTotal,
    conversionPath: [
      { occurredAt: quoteAt, channel: 'Teklif', source: EventSource.QUOTE_SYSTEM, touchType: 'quote' as const },
      ...(paidTotal > 0
        ? [{ occurredAt: daysAgo(0, 10), channel: 'Ödeme', source: EventSource.PAYMENT_API, touchType: 'payment' as const }]
        : []),
    ],
    canonicalAttribution: {
      firstTouchAt: firstAt,
      firstUtmSource: 'google',
      firstUtmMedium: 'cpc',
      firstUtmCampaign: 'marka-tr-search',
      firstGclid: 'CjwKCAjw_demo_gclid_001',
      firstLandingUrl: `${DEMO_SITE}/hizmetler`,
      gaClientId: '1234567890.9876543210',
      lastGaSessionId: '1748012345',
      attributionSyncedAt: new Date(),
    },
    dataQuality: {
      hasMarketingTouches: true,
      hasQuotes: true,
      hasPayments: paidTotal > 0,
      missingUtm: false,
      timelineEntries: 6,
      marketingEvents: 5,
    },
  };
}

type JourneyPayload = {
  person: {
    id: string;
    displayName?: string | null;
    primaryPhone?: string | null;
    primaryEmail?: string | null;
    totalQuoteAmount?: number;
    totalApprovedAmount?: number;
    totalPaidAmount?: number;
    firstTouchAt?: Date | null;
  };
  timelineReadModel: 'timeline' | 'touchpoint';
  canonicalAttribution: unknown;
  identities: unknown[];
  quotes: Array<{
    id: string;
    amount: number;
    currency: string;
    status: QuoteStatus;
    offering?: string | null;
    quotedAt: Date;
    externalQuoteId?: string;
  }>;
  timeline: unknown[];
  stats: {
    touchpointCount: number;
    quoteCount: number;
    approvedQuotes: number;
    totalQuoteAmount: number;
    totalApprovedAmount: number;
    totalPaidAmount: number;
  };
};

export function enrichPersonJourney(real: JourneyPayload): JourneyPayload {
  const name = real.person.displayName || real.person.primaryPhone || 'Müşteri';
  const quote = real.quotes[0];
  const quoteAt = quote?.quotedAt ?? daysAgo(1, 18);
  const quoteAmount = quote?.amount ?? real.person.totalQuoteAmount ?? 8700;
  const quoteCurrency = quote?.currency ?? 'EUR';
  const offering = quote?.offering ?? 'Kurumsal web sitesi';

  const firstAt = daysAgo(12, 9);

  const timeline = [
    {
      id: 'demo-journey-1',
      type: 'timeline' as const,
      kind: TimelineEntryKind.MARKETING,
      source: EventSource.GTM,
      eventType: MarketingEventType.PAGE_VIEW,
      title: `Sayfa görüntüleme — /hizmetler`,
      description: 'Kaynak: google · Ortam: cpc · Kampanya: marka-tr-search',
      occurredAt: firstAt,
      metadata: {
        landingUrl: `${DEMO_SITE}/hizmetler`,
        utmSource: 'google',
        utmMedium: 'cpc',
        utmCampaign: 'marka-tr-search',
        gclid: 'CjwKCAjw_demo_gclid_001',
      },
      quote: null,
      payment: null,
    },
    {
      id: 'demo-journey-2',
      type: 'timeline' as const,
      kind: TimelineEntryKind.MARKETING,
      source: EventSource.GTM,
      eventType: MarketingEventType.SCROLL,
      title: 'Scroll — /hizmetler',
      description: 'Kaynak: google · Ortam: cpc · Kampanya: marka-tr-search',
      occurredAt: daysAgo(12, 9),
      metadata: {
        landingUrl: `${DEMO_SITE}/hizmetler`,
        utmCampaign: 'marka-tr-search',
      },
      quote: null,
      payment: null,
    },
    {
      id: 'demo-journey-3',
      type: 'timeline' as const,
      kind: TimelineEntryKind.MARKETING,
      source: EventSource.GTM,
      eventType: MarketingEventType.CTA_CLICK,
      title: 'CTA tıklaması — Randevu Al',
      description: 'Kaynak: google · Kampanya: marka-tr-search',
      occurredAt: daysAgo(8, 14),
      metadata: {
        landingUrl: `${DEMO_SITE}/hizmetler`,
        utmCampaign: 'marka-tr-search',
      },
      quote: null,
      payment: null,
    },
    {
      id: 'demo-journey-4',
      type: 'timeline' as const,
      kind: TimelineEntryKind.MARKETING,
      source: EventSource.GTM,
      eventType: MarketingEventType.FORM_SUBMIT,
      title: 'Form gönderildi — İletişim formu',
      description: 'Kaynak: google · Ortam: cpc · Referrer: google.com',
      occurredAt: daysAgo(3, 10),
      metadata: {
        landingUrl: `${DEMO_SITE}/iletisim`,
        utmCampaign: 'marka-tr-search',
        utmSource: 'google',
      },
      quote: null,
      payment: null,
    },
    {
      id: 'demo-journey-5',
      type: 'timeline' as const,
      kind: TimelineEntryKind.MARKETING,
      source: EventSource.GTM,
      eventType: MarketingEventType.WHATSAPP_CLICK,
      title: 'WhatsApp tıklaması',
      description: 'Kaynak: google · Kampanya: marka-tr-search',
      occurredAt: daysAgo(1, 16),
      metadata: {
        landingUrl: `${DEMO_SITE}/hizmetler`,
        utmCampaign: 'marka-tr-search',
      },
      quote: null,
      payment: null,
    },
    {
      id: quote?.id ? `demo-journey-quote-${quote.id}` : 'demo-journey-quote',
      type: 'timeline' as const,
      kind: TimelineEntryKind.QUOTE,
      source: EventSource.QUOTE_SYSTEM,
      eventType: MarketingEventType.QUOTE_CREATED,
      title: `Teklif oluşturuldu — ${name}`,
      description: `${offering} · ${quoteAmount} ${quoteCurrency}`,
      occurredAt: quoteAt,
      metadata: {
        externalQuoteId: quote?.externalQuoteId ?? 'DEMO-QUOTE-001',
        status: quote?.status ?? QuoteStatus.PENDING,
      },
      quote: quote
        ? {
            id: quote.id,
            externalQuoteId: quote.externalQuoteId ?? 'DEMO-QUOTE-001',
            amount: quote.amount,
            currency: quote.currency,
            status: quote.status,
            offering: quote.offering,
          }
        : {
            id: 'demo-quote-id',
            externalQuoteId: 'DEMO-QUOTE-001',
            amount: quoteAmount,
            currency: quoteCurrency,
            status: QuoteStatus.PENDING,
            offering,
          },
      payment: null,
      quoteId: quote?.id ?? 'demo-quote-id',
    },
  ];

  return {
    ...real,
    timelineReadModel: 'timeline',
    canonicalAttribution: {
      firstTouchAt: firstAt,
      firstTouchSource: EventSource.GTM,
      firstUtmSource: 'google',
      firstUtmMedium: 'cpc',
      firstUtmCampaign: 'marka-tr-search',
      firstGclid: 'CjwKCAjw_demo_gclid_001',
      firstLandingUrl: `${DEMO_SITE}/hizmetler`,
      gaClientId: '1234567890.9876543210',
      lastGaSessionId: '1748012345',
      attributionSyncedAt: new Date(),
    },
    timeline,
    stats: {
      touchpointCount: timeline.length,
      quoteCount: real.stats.quoteCount || real.quotes.length || 1,
      approvedQuotes: real.stats.approvedQuotes,
      totalQuoteAmount: real.stats.totalQuoteAmount || quoteAmount,
      totalApprovedAmount: real.stats.totalApprovedAmount,
      totalPaidAmount: real.stats.totalPaidAmount,
    },
  };
}

export function getDemoRevenueSummary(days = 30) {
  return {
    periodDays: days,
    today: {
      quotes: 3,
      approvedQuotes: 1,
      approvedAmount: 12400,
      payments: 2,
      paidAmount: 18600,
    },
    totals: {
      newPersons: 47,
      quotes: 38,
      approvedQuotes: 14,
      payments: 11,
      totalQuoteAmount: 412800,
      approvedAmount: 186400,
      paidAmount: 142600,
      formSubmits: 62,
      whatsappClicks: 48,
      phoneClicks: 35,
      adSpend: 48250.75,
      totalCalls: 28,
      answeredCalls: 22,
      missedCalls: 6,
      callAnswerRate: 0.786,
    },
    kpis: {
      costPerLead: 259.41,
      costPerQuote: 1269.76,
      quoteApprovalRate: 0.368,
      realRoas: 2.95,
      netRevenue: 94349.25,
      costPerApprovedQuote: 3446.48,
      costPerPayment: 4386.43,
    },
    topChannels: [
      {
        channel: 'Google Ads',
        persons: 28,
        quotes: 22,
        approvedQuotes: 9,
        approvedAmount: 118200,
        paidAmount: 86400,
      },
      {
        channel: 'Organik Arama',
        persons: 12,
        quotes: 9,
        approvedQuotes: 3,
        approvedAmount: 42000,
        paidAmount: 31200,
      },
      {
        channel: 'Meta Ads',
        persons: 5,
        quotes: 4,
        approvedQuotes: 1,
        approvedAmount: 15200,
        paidAmount: 12000,
      },
      {
        channel: 'Direct',
        persons: 2,
        quotes: 3,
        approvedQuotes: 1,
        approvedAmount: 11000,
        paidAmount: 13000,
      },
    ],
  };
}

export function getDemoChannelBreakdown(days = 30) {
  return {
    periodDays: days,
    attributionReadModel: 'timeline_preferred',
    channels: [
      {
        channel: 'Google Ads',
        persons: 28,
        quotes: 22,
        approvedQuotes: 9,
        approvedAmount: 118200,
        paidAmount: 86400,
      },
      {
        channel: 'Organik Arama',
        persons: 12,
        quotes: 9,
        approvedQuotes: 3,
        approvedAmount: 42000,
        paidAmount: 31200,
      },
      {
        channel: 'Meta Ads',
        persons: 5,
        quotes: 4,
        approvedQuotes: 1,
        approvedAmount: 15200,
        paidAmount: 12000,
      },
      {
        channel: 'Direct',
        persons: 2,
        quotes: 3,
        approvedQuotes: 1,
        approvedAmount: 11000,
        paidAmount: 13000,
      },
    ],
    eventCounts: {
      PAGE_VIEW: 842,
      FORM_SUBMIT: 62,
      WHATSAPP_CLICK: 48,
      PHONE_CLICK: 35,
      CTA_CLICK: 156,
      QUOTE_CREATED: 38,
      PAYMENT_RECEIVED: 11,
    },
  };
}

export function getDemoAttributionSamples(limit = 10) {
  const samples = [
    { name: 'Beyazıt K.', campaign: 'marka-tr-search', channel: 'Google Ads' },
    { name: 'Ayşe M.', campaign: 'premium-paket', channel: 'Google Ads' },
    { name: 'Mehmet T.', campaign: 'organik-blog', channel: 'Organik Arama' },
    { name: 'Zeynep A.', campaign: 'meta-leads-q2', channel: 'Meta Ads' },
    { name: 'Can D.', campaign: 'remarketing-sepet', channel: 'Google Ads' },
    { name: 'Elif S.', campaign: 'marka-tr-search', channel: 'Google Ads' },
    { name: 'Burak Y.', campaign: 'direct-return', channel: 'Direct' },
    { name: 'Selin R.', campaign: 'youtube-bilinirlik', channel: 'YouTube' },
  ];

  return samples.slice(0, limit).map((sample, index) => {
    const quoteAt = daysAgo(index + 1, 14);
    const firstAt = daysAgo(index + 10, 9);
    const firstTouch = marketingTouch({
      occurredAt: firstAt,
      channel: sample.channel,
      utmCampaign: sample.campaign,
      landingUrl: `${DEMO_SITE}/${sample.campaign.replace(/-/g, '/')}`,
    });

    return {
      personId: `demo-person-${index + 1}`,
      displayName: sample.name,
      firstTouch,
      lastTouch: marketingTouch({
        occurredAt: daysAgo(index, 11),
        channel: sample.channel,
        utmCampaign: sample.campaign,
      }),
      latestQuote: {
        amount: 6500 + index * 1200,
        status: index % 3 === 0 ? QuoteStatus.APPROVED : QuoteStatus.PENDING,
        offering: 'Kurumsal web sitesi',
      },
      latestPayment:
        index % 4 === 0
          ? { amount: 4200 + index * 800, status: 'COMPLETED' as const }
          : null,
    };
  });
}

const DEMO_PHONES = [
  '+905321112233',
  '+905339876543',
  '+905551234567',
  '+905442233445',
  '+905667788990',
  '+905321998877',
  '+905334455667',
  '+905556677889',
];

export function getDemoPersonsList(
  organizationId: string,
  options?: { search?: string; limit?: number; offset?: number; page?: number },
) {
  const limit = options?.limit ?? 25;
  const offset = options?.offset ?? ((options?.page ?? 1) - 1) * limit;
  const search = options?.search?.trim().toLowerCase();

  let items = getDemoAttributionSamples(8).map((sample, index) => {
    const quoteAmount = sample.latestQuote.amount;
    const approved = sample.latestQuote.status === QuoteStatus.APPROVED;
    const paid = sample.latestPayment?.amount ?? 0;

    return {
      id: sample.personId,
      organizationId,
      displayName: sample.displayName,
      primaryPhone: DEMO_PHONES[index] ?? `+9053${String(1000000 + index)}`,
      primaryEmail: null,
      externalContactId: `DEMO-PAT-${String(index + 1).padStart(3, '0')}`,
      firstSeenAt: sample.firstTouch.occurredAt,
      lastSeenAt: sample.lastTouch.occurredAt,
      totalQuoteAmount: quoteAmount,
      totalApprovedAmount: approved ? quoteAmount : 0,
      totalPaidAmount: paid,
      firstTouchAt: sample.firstTouch.occurredAt,
      firstTouchSource: sample.firstTouch.source,
      firstUtmSource: sample.firstTouch.utmSource,
      firstUtmMedium: sample.firstTouch.utmMedium,
      firstUtmCampaign: sample.firstTouch.utmCampaign,
      firstGclid: sample.firstTouch.gclid ?? null,
      firstLandingUrl: sample.firstTouch.landingUrl,
      gaClientId: '1234567890.9876543210',
      lastGaSessionId: '1748012345',
      attributionSyncedAt: new Date(),
      metadata: { demo: true },
      createdAt: sample.firstTouch.occurredAt,
      updatedAt: sample.lastTouch.occurredAt,
    };
  });

  if (search) {
    items = items.filter(
      (person) =>
        person.displayName?.toLowerCase().includes(search) ||
        person.primaryPhone?.includes(search.replace(/\D/g, '')) ||
        person.externalContactId?.toLowerCase().includes(search),
    );
  }

  const total = items.length;
  const pageItems = items.slice(offset, offset + limit);
  const page = options?.page ?? Math.floor(offset / limit) + 1;

  return {
    items: pageItems,
    total,
    page,
    pageSize: limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

export function buildDemoPersonJourney(personId: string, organizationId: string) {
  const samples = getDemoAttributionSamples(8);
  const index = samples.findIndex((s) => s.personId === personId);
  const sample = index >= 0 ? samples[index] : samples[0];
  const phone = DEMO_PHONES[index >= 0 ? index : 0] ?? '+905321112233';
  const quoteAmount = sample.latestQuote.amount;

  const person = {
    id: personId,
    organizationId,
    displayName: sample.displayName,
    primaryPhone: phone,
    primaryEmail: null,
    externalContactId: `DEMO-PAT-${String((index >= 0 ? index : 0) + 1).padStart(3, '0')}`,
    firstSeenAt: sample.firstTouch.occurredAt,
    lastSeenAt: sample.lastTouch.occurredAt,
    totalQuoteAmount: quoteAmount,
    totalApprovedAmount: sample.latestQuote.status === QuoteStatus.APPROVED ? quoteAmount : 0,
    totalPaidAmount: sample.latestPayment?.amount ?? 0,
    firstTouchAt: null,
    firstTouchSource: null,
    firstUtmSource: null,
    firstUtmMedium: null,
    firstUtmCampaign: null,
    firstGclid: null,
    firstLandingUrl: null,
    gaClientId: null,
    lastGaSessionId: null,
    attributionSyncedAt: null,
    metadata: { demo: true },
    createdAt: sample.firstTouch.occurredAt,
    updatedAt: sample.lastTouch.occurredAt,
  };

  const payload = {
    person,
    timelineReadModel: 'touchpoint' as const,
    canonicalAttribution: null,
    identities: [
      {
        id: `demo-identity-${personId}`,
        personId,
        kind: 'PHONE',
        value: phone,
        source: EventSource.GTM,
        confidence: 'HIGH',
      },
    ],
    quotes: [
      {
        id: `demo-quote-${personId}`,
        externalQuoteId: `DEMO-QUOTE-${String((index >= 0 ? index : 0) + 1).padStart(3, '0')}`,
        amount: quoteAmount,
        currency: 'EUR',
        status: sample.latestQuote.status,
        offering: sample.latestQuote.offering,
        quotedAt: daysAgo((index >= 0 ? index : 0) + 1, 14),
      },
    ],
    timeline: [],
    stats: {
      touchpointCount: 0,
      quoteCount: 1,
      approvedQuotes: sample.latestQuote.status === QuoteStatus.APPROVED ? 1 : 0,
      totalQuoteAmount: quoteAmount,
      totalApprovedAmount: sample.latestQuote.status === QuoteStatus.APPROVED ? quoteAmount : 0,
      totalPaidAmount: sample.latestPayment?.amount ?? 0,
    },
  };

  return enrichPersonJourney(payload);
}

function demoMatchEvidence(personId: string, campaign: string, gclid: string, phone: string) {
  return [
    {
      kind: MatchSignalKind.GCLID,
      label: 'Google gclid',
      weight: 100,
      inputValue: gclid,
      matchedValue: gclid,
      matched: true,
      personId,
      source: 'GTM',
    },
    {
      kind: MatchSignalKind.GA4_CLIENT_ID,
      label: 'GA4 Client ID',
      weight: 90,
      inputValue: '1234567890.9876543210',
      matchedValue: '1234567890.9876543210',
      matched: true,
      personId,
      source: 'GA4',
    },
    {
      kind: MatchSignalKind.UTM_CAMPAIGN,
      label: 'UTM Kampanya',
      weight: 30,
      inputValue: campaign,
      matchedValue: campaign,
      matched: true,
      personId,
      source: 'GTM',
    },
    {
      kind: MatchSignalKind.PHONE,
      label: 'Telefon',
      weight: 100,
      inputValue: phone,
      matchedValue: phone,
      matched: true,
      personId,
      source: 'CRM',
    },
    {
      kind: MatchSignalKind.MESSAGE_TIMING,
      label: 'Mesaj Zamanlaması',
      weight: 25,
      inputValue: 'WhatsApp tıklama +12 dk',
      matchedValue: 'Form gönderimi',
      matched: true,
      personId,
      source: 'WhatsApp',
    },
    {
      kind: MatchSignalKind.NAME_SIMILARITY,
      label: 'İsim Benzerliği',
      weight: 20,
      inputValue: 'Form adı',
      matchedValue: 'CRM adı',
      matched: false,
      personId,
      source: 'CRM',
    },
  ];
}

export function getDemoMatchingCenterOverview() {
  const samples = getDemoAttributionSamples(8);
  const pendingReviews = samples.slice(0, 3).map((sample, index) => {
    const phone = DEMO_PHONES[index] ?? '+905321112233';
    const score = index === 0 ? 72 : index === 1 ? 58 : 84;
    const band =
      score >= 80
        ? MatchConfidenceBand.VERY_HIGH
        : score >= 60
          ? MatchConfidenceBand.POSSIBLE
          : MatchConfidenceBand.LOW;

    return {
      id: `demo-decision-${index + 1}`,
      score,
      confidenceBand: band,
      confidenceBandLabel:
        band === MatchConfidenceBand.VERY_HIGH
          ? 'Çok Yüksek Olasılık'
          : band === MatchConfidenceBand.POSSIBLE
            ? 'Olası Eşleşme'
            : 'Düşük Güven',
      outcome: MatchDecisionOutcome.PENDING_REVIEW,
      outcomeLabel: 'İnceleme Bekliyor',
      entityType: MatchEntityType.WHATSAPP,
      createdAt: daysAgo(index, 15),
      aiSummary:
        index === 0
          ? 'gclid + GA4 client ID + WhatsApp zamanlaması birlikte güçlü eşleşme sinyali veriyor.'
          : index === 1
            ? 'Telefon tek başına yeterli değil; kampanya ve landing page sinyalleri destekliyor.'
            : 'CRM teklif kaydı ile site formu aynı gün içinde oluşmuş.',
      person: {
        id: sample.personId,
        displayName: sample.displayName,
        primaryPhone: phone,
      },
    };
  });

  return {
    stats: {
      totalMatchedPersons: 34,
      totalMatchedDecisions: 41,
      pendingReview: 3,
      unmatched: 2,
      newPersons: 6,
      averageConfidenceScore: 78,
      unmatchedWhatsapp: 2,
      unmatchedQuotes: 1,
      unmatchedPayments: 0,
      unmatchedLeads: 1,
    },
    attribution: {
      topSources: [
        { name: 'GTM', count: 18, revenue: 86400 },
        { name: 'GA4', count: 9, revenue: 38200 },
        { name: 'QUOTE_SYSTEM', count: 5, revenue: 24100 },
      ],
      topCampaigns: [
        { name: 'marka-tr-search', count: 14, revenue: 71200 },
        { name: 'premium-paket', count: 8, revenue: 32800 },
        { name: 'meta-leads-q2', count: 5, revenue: 18600 },
      ],
      topLandingPages: [
        { name: '/hizmetler', count: 16, revenue: 78400 },
        { name: '/premium-paket', count: 7, revenue: 29400 },
        { name: '/iletisim', count: 4, revenue: 12200 },
      ],
    },
    pendingReviews,
    unmatchedWhatsapp: [
      {
        id: 'demo-wa-unmatched-1',
        organizationId: 'demo-org',
        phone: '+905309998877',
        displayName: 'Anonim WhatsApp',
        personId: null,
        firstMessageAt: daysAgo(0, 9),
        lastMessageAt: daysAgo(0, 8),
        messageCount: 3,
        createdAt: daysAgo(0, 9),
        updatedAt: daysAgo(0, 8),
      },
      {
        id: 'demo-wa-unmatched-2',
        organizationId: 'demo-org',
        phone: '+905312223344',
        displayName: null,
        personId: null,
        firstMessageAt: daysAgo(1, 11),
        lastMessageAt: daysAgo(1, 10),
        messageCount: 1,
        createdAt: daysAgo(1, 11),
        updatedAt: daysAgo(1, 10),
      },
    ],
  };
}

export function getDemoPersonMatchDetail(personId: string, organizationId = 'demo-org') {
  const journey = buildDemoPersonJourney(personId, organizationId);
  const samples = getDemoAttributionSamples(8);
  const index = Math.max(
    0,
    samples.findIndex((s) => s.personId === personId),
  );
  const sample = samples[index] ?? samples[0];
  const phone = DEMO_PHONES[index] ?? '+905321112233';
  const campaign = sample.firstTouch.utmCampaign ?? 'marka-tr-search';
  const gclid = sample.firstTouch.gclid ?? 'CjwKCAjw_demo_gclid_001';
  const evidence = demoMatchEvidence(personId, campaign, gclid, phone);
  const score = index === 1 ? 72 : index === 2 ? 58 : 91;
  const band =
    score >= 95
      ? MatchConfidenceBand.CERTAIN
      : score >= 80
        ? MatchConfidenceBand.VERY_HIGH
        : score >= 60
          ? MatchConfidenceBand.POSSIBLE
          : MatchConfidenceBand.LOW;
  const outcome =
    score >= 60 ? MatchDecisionOutcome.MATCHED : MatchDecisionOutcome.PENDING_REVIEW;

  return {
    person: journey.person,
    timeline: journey.timeline,
    canonicalAttribution: journey.canonicalAttribution,
    matchConfidence: {
      score,
      band,
      bandLabel:
        band === MatchConfidenceBand.CERTAIN
          ? 'Kesin Eşleşme'
          : band === MatchConfidenceBand.VERY_HIGH
            ? 'Çok Yüksek Olasılık'
            : band === MatchConfidenceBand.POSSIBLE
              ? 'Olası Eşleşme'
              : 'Düşük Güven',
      outcome,
      outcomeLabel: outcome === MatchDecisionOutcome.MATCHED ? 'Eşleşti' : 'İnceleme Bekliyor',
      aiSummary:
        'Google Ads tıklaması (gclid), GA4 oturumu ve WhatsApp tıklama zamanlaması aynı kişiye işaret ediyor. Telefon numarası CRM kaydıyla örtüşüyor.',
    },
    evidence: evidence.map((e) => ({
      ...e,
      status: e.matched ? 'matched' : 'not_matched',
      statusLabel: e.matched ? '✓ Eşleşti' : '✗ Eşleşmedi',
    })),
    evidenceMatched: evidence.filter((e) => e.matched),
    decisions: [
      {
        id: `demo-decision-${personId}`,
        score,
        confidenceBand: band,
        confidenceBandLabel:
          band === MatchConfidenceBand.CERTAIN
            ? 'Kesin Eşleşme'
            : band === MatchConfidenceBand.VERY_HIGH
              ? 'Çok Yüksek Olasılık'
              : 'Olası Eşleşme',
        outcome,
        outcomeLabel: outcome === MatchDecisionOutcome.MATCHED ? 'Eşleşti' : 'İnceleme Bekliyor',
        entityType: MatchEntityType.MARKETING_EVENT,
        createdAt: daysAgo(index, 2),
        aiSummary: 'Demo eşleştirme kanıtları — gerçek veri için GTM ingest gerekir.',
        person: {
          id: personId,
          displayName: journey.person.displayName,
          primaryPhone: phone,
        },
      },
    ],
    whatsappConversations: [
      {
        id: `demo-wa-${personId}`,
        organizationId,
        personId,
        phone,
        displayName: journey.person.displayName,
        firstMessageAt: daysAgo(index, 1),
        lastMessageAt: daysAgo(index, 1),
        messageCount: 4,
        createdAt: daysAgo(index, 1),
        updatedAt: daysAgo(index, 1),
      },
    ],
    attribution: {
      googleCampaign: campaign,
      metaCampaign: index === 3 ? 'meta-leads-q2' : null,
      landingPage: sample.firstTouch.landingUrl,
      firstVisit: (journey.canonicalAttribution as { firstTouchAt?: Date } | null)?.firstTouchAt,
      gclid,
    },
  };
}
