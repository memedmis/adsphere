import { EventSource, MarketingEvent, Touchpoint } from '@prisma/client';
import { AttributionTouch, resolveChannel } from './attribution.util';

export function readPayloadString(
  payload: Record<string, unknown> | null | undefined,
  ...keys: string[]
): string | undefined {
  if (!payload) return undefined;
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

export function marketingEventToTouch(event: MarketingEvent): AttributionTouch {
  const payload = event.payload as Record<string, unknown> | null | undefined;
  const gbraid = readPayloadString(payload, 'gbraid');
  const wbraid = readPayloadString(payload, 'wbraid');

  const touch: AttributionTouch = {
    occurredAt: event.occurredAt,
    channel: '',
    source: event.source,
    utmSource: event.utmSource,
    utmMedium: event.utmMedium,
    utmCampaign: event.utmCampaign,
    utmTerm: event.utmTerm,
    landingUrl: event.landingUrl,
    gclid: event.gclid ?? readPayloadString(payload, 'gclid'),
    gbraid,
    wbraid,
    yclid: event.yclid ?? readPayloadString(payload, 'yclid'),
    fbclid: event.fbclid ?? readPayloadString(payload, 'fbclid'),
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

export function touchpointToTouch(
  touchpoint: Touchpoint & { marketingEvent?: MarketingEvent | null },
): AttributionTouch | null {
  if (touchpoint.quoteId || touchpoint.paymentId) return null;
  if (touchpoint.marketingEvent) return marketingEventToTouch(touchpoint.marketingEvent);

  const metadata = touchpoint.metadata as Record<string, unknown> | null | undefined;
  const payload = metadata;

  const touch: AttributionTouch = {
    occurredAt: touchpoint.occurredAt,
    channel: '',
    source: touchpoint.source,
    utmSource: readPayloadString(payload, 'utmSource'),
    utmMedium: readPayloadString(payload, 'utmMedium'),
    utmCampaign: readPayloadString(payload, 'utmCampaign'),
    utmTerm: readPayloadString(payload, 'utmTerm'),
    landingUrl: readPayloadString(payload, 'landingUrl'),
    gclid: readPayloadString(payload, 'gclid'),
    gbraid: readPayloadString(payload, 'gbraid'),
    wbraid: readPayloadString(payload, 'wbraid'),
    yclid: readPayloadString(payload, 'yclid'),
    fbclid: readPayloadString(payload, 'fbclid'),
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

export function hasMarketingSignal(touch: AttributionTouch): boolean {
  return Boolean(
    touch.utmSource ||
      touch.utmCampaign ||
      touch.gclid ||
      touch.gbraid ||
      touch.wbraid ||
      touch.yclid ||
      touch.fbclid ||
      touch.landingUrl,
  );
}

export function dedupeTouches(touches: AttributionTouch[]): AttributionTouch[] {
  const seen = new Set<string>();
  const result: AttributionTouch[] = [];

  for (const touch of [...touches].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())) {
    const key = [
      touch.occurredAt.toISOString(),
      touch.source,
      touch.utmCampaign ?? '',
      touch.gclid ?? '',
      touch.landingUrl ?? '',
    ].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(touch);
  }

  return result;
}

export function pickFirstMarketingTouch(touches: AttributionTouch[]): AttributionTouch | null {
  if (!touches.length) return null;
  const withSignal = touches.find(hasMarketingSignal);
  return withSignal ?? touches[0] ?? null;
}

export function pickLastMarketingTouch(
  touches: AttributionTouch[],
  before?: Date,
): AttributionTouch | null {
  const filtered = before
    ? touches.filter((touch) => touch.occurredAt.getTime() <= before.getTime())
    : touches;
  if (!filtered.length) return null;
  const sorted = [...filtered].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  const withSignal = sorted.find(hasMarketingSignal);
  return withSignal ?? sorted[0] ?? null;
}

export function conversionMilestone(
  occurredAt: Date,
  source: EventSource,
  touchType: 'quote' | 'payment',
  label: string,
): AttributionTouch {
  return {
    occurredAt,
    channel: label,
    source,
    touchType,
  };
}
