import { createHash } from 'crypto';
import { EventSource, MarketingEventType } from '@prisma/client';

export interface DedupeKeyInput {
  source: EventSource;
  eventType: MarketingEventType;
  eventId?: string;
  occurredAt?: string;
  sessionId?: string;
  visitorId?: string;
  phone?: string;
  email?: string;
  landingUrl?: string;
  gclid?: string;
}

/**
 * Deterministic idempotency key for marketing events.
 *
 * - If the client supplies an explicit eventId, that wins (external systems can
 *   safely retry the same payload).
 * - Otherwise, when the client supplies its own occurredAt timestamp, we hash the
 *   stable identifying fields; a retried delivery of the same event collapses to
 *   the same key.
 * - When occurredAt is server-assigned (absent in DTO), no key is derived: each
 *   call is treated as a distinct event, so we never falsely dedupe.
 */
export function buildEventDedupeKey(input: DedupeKeyInput): string | undefined {
  if (input.eventId?.trim()) {
    return `ext:${input.source}:${input.eventId.trim()}`;
  }

  if (!input.occurredAt) return undefined;

  const identity = input.sessionId || input.visitorId || input.phone || input.email || input.gclid;
  if (!identity) return undefined;

  const raw = [
    input.source,
    input.eventType,
    input.occurredAt,
    identity,
    input.landingUrl ?? '',
  ].join('|');

  return `auto:${createHash('sha256').update(raw).digest('hex').slice(0, 40)}`;
}
