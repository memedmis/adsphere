import { EventSource } from '@prisma/client';

export interface PersonTouchSnapshot {
  occurredAt: Date;
  source: EventSource;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  gclid?: string | null;
  yclid?: string | null;
  fbclid?: string | null;
  landingUrl?: string | null;
  referrer?: string | null;
  sessionId?: string | null;
  visitorId?: string | null;
}

export function hasAttributionSignal(snapshot: PersonTouchSnapshot): boolean {
  return Boolean(
    snapshot.utmSource ||
      snapshot.utmMedium ||
      snapshot.utmCampaign ||
      snapshot.utmContent ||
      snapshot.utmTerm ||
      snapshot.gclid ||
      snapshot.yclid ||
      snapshot.fbclid ||
      snapshot.landingUrl ||
      snapshot.referrer,
  );
}

export function trimOrNull(value?: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}
