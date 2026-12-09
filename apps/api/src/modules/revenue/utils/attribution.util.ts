import { EventSource, MarketingEvent, Person } from '@prisma/client';

export interface AttributionTouch {
  occurredAt: Date;
  channel: string;
  source: EventSource;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmTerm?: string | null;
  landingUrl?: string | null;
  gclid?: string | null;
  gbraid?: string | null;
  wbraid?: string | null;
  yclid?: string | null;
  fbclid?: string | null;
  touchType?: 'marketing' | 'quote' | 'payment';
}

type ChannelSignal = {
  source: EventSource;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  gclid?: string | null;
  gbraid?: string | null;
  wbraid?: string | null;
  yclid?: string | null;
  fbclid?: string | null;
};

export function resolveChannel(event: ChannelSignal): string {
  if (
    event.gclid ||
    event.gbraid ||
    event.wbraid ||
    event.utmSource?.toLowerCase().includes('google')
  ) {
    return 'Google Ads';
  }
  if (event.yclid || event.utmSource?.toLowerCase().includes('yandex')) return 'Yandex';
  if (event.fbclid || event.utmSource?.toLowerCase().includes('facebook') || event.utmSource?.toLowerCase().includes('meta')) {
    return 'Meta Ads';
  }
  if (event.utmSource) return event.utmSource;
  if (event.source === EventSource.YANDEX_METRICA) return 'Yandex Metrica';
  if (event.source === EventSource.GA4 || event.source === EventSource.GTM || event.source === EventSource.WEBSITE) {
    return 'Organik / Direct';
  }
  if (event.source === EventSource.WHATSAPP) return 'WhatsApp';
  if (event.source === EventSource.PHONE) return 'Telefon';
  if (event.source === EventSource.FORM) return 'Form';
  return event.source;
}

export function toAttributionTouch(event: MarketingEvent): AttributionTouch {
  const payload = event.payload as Record<string, unknown> | null | undefined;
  const gbraid =
    typeof payload?.gbraid === 'string' ? payload.gbraid : undefined;
  const wbraid =
    typeof payload?.wbraid === 'string' ? payload.wbraid : undefined;

  const touch: AttributionTouch = {
    occurredAt: event.occurredAt,
    channel: '',
    source: event.source,
    utmSource: event.utmSource,
    utmMedium: event.utmMedium,
    utmCampaign: event.utmCampaign,
    utmTerm: event.utmTerm,
    landingUrl: event.landingUrl,
    gclid: event.gclid,
    gbraid,
    wbraid,
    yclid: event.yclid,
    fbclid: event.fbclid,
    touchType: 'marketing',
  };
  touch.channel = resolveChannel({
    source: touch.source,
    utmSource: touch.utmSource,
    utmMedium: touch.utmMedium,
    utmCampaign: touch.utmCampaign,
    gclid: touch.gclid,
    gbraid: touch.gbraid,
    wbraid: touch.wbraid,
    yclid: touch.yclid,
    fbclid: touch.fbclid,
  });
  return touch;
}

export function pickFirstTouch(events: MarketingEvent[]): AttributionTouch | null {
  if (!events.length) return null;
  const sorted = [...events].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  const withSignal = sorted.find(
    (e) =>
      e.utmSource ||
      e.utmCampaign ||
      e.gclid ||
      e.yclid ||
      e.fbclid ||
      e.landingUrl ||
      (e.payload as Record<string, unknown> | null)?.gbraid ||
      (e.payload as Record<string, unknown> | null)?.wbraid,
  );
  return toAttributionTouch(withSignal ?? sorted[0]);
}

export function pickLastTouch(events: MarketingEvent[], before?: Date): AttributionTouch | null {
  if (!events.length) return null;
  const filtered = before
    ? events.filter((e) => e.occurredAt.getTime() <= before.getTime())
    : events;
  if (!filtered.length) return null;
  const sorted = [...filtered].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  const withSignal = sorted.find(
    (e) =>
      e.utmSource ||
      e.utmCampaign ||
      e.gclid ||
      e.yclid ||
      e.fbclid ||
      e.landingUrl ||
      (e.payload as Record<string, unknown> | null)?.gbraid ||
      (e.payload as Record<string, unknown> | null)?.wbraid,
  );
  return toAttributionTouch(withSignal ?? sorted[0]);
}

export function canonicalPersonToFirstTouch(person: Person): AttributionTouch | null {
  if (!person.firstTouchAt) return null;

  const pseudoEvent = {
    source: person.firstTouchSource ?? EventSource.MANUAL,
    utmSource: person.firstUtmSource,
    utmMedium: person.firstUtmMedium,
    utmCampaign: person.firstUtmCampaign,
    utmTerm: person.firstUtmTerm,
    gclid: person.firstGclid,
    yclid: person.firstYclid,
    fbclid: person.firstFbclid,
    landingUrl: person.firstLandingUrl,
  };

  return {
    occurredAt: person.firstTouchAt,
    channel: resolveChannel(pseudoEvent),
    source: person.firstTouchSource ?? EventSource.MANUAL,
    utmSource: person.firstUtmSource,
    utmMedium: person.firstUtmMedium,
    utmCampaign: person.firstUtmCampaign,
    utmTerm: person.firstUtmTerm,
    landingUrl: person.firstLandingUrl,
    gclid: person.firstGclid,
    yclid: person.firstYclid,
    fbclid: person.firstFbclid,
  };
}

export function pickFirstTouchFromPerson(
  person: Person,
  events: MarketingEvent[],
): { touch: AttributionTouch | null; readModel: 'canonical_person' | 'marketing_event' } {
  const canonical = canonicalPersonToFirstTouch(person);
  if (canonical) {
    return { touch: canonical, readModel: 'canonical_person' };
  }
  return { touch: pickFirstTouch(events), readModel: 'marketing_event' };
}
