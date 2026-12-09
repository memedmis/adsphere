import { Injectable } from '@nestjs/common';
import { currentSchemaVersion } from './event-envelope';

export type UpcastFn = (payload: Record<string, unknown>) => Record<string, unknown>;

/**
 * Registry of `eventType -> { fromVersion: upcastFn }` steps. A payload persisted at
 * schemaVersion N is walked forward one step at a time (N -> N+1 -> ... -> current)
 * before being handed to any consumer, so old DomainEvent rows never need rewriting
 * and consumers only ever see the current shape.
 *
 * Example for when QuoteCreated ever needs a v1 -> v2 migration:
 *   QuoteCreated: { 1: (payload) => ({ ...payload, currency: payload.currency ?? 'TRY' }) }
 */
const UPCASTERS: Record<string, Record<number, UpcastFn>> = {};

@Injectable()
export class EventUpcasterService {
  register(eventType: string, fromVersion: number, upcast: UpcastFn) {
    UPCASTERS[eventType] = UPCASTERS[eventType] ?? {};
    UPCASTERS[eventType][fromVersion] = upcast;
  }

  upcast(eventType: string, schemaVersion: number, payload: Record<string, unknown>): {
    payload: Record<string, unknown>;
    schemaVersion: number;
  } {
    let version = schemaVersion;
    let data = payload;
    const target = currentSchemaVersion(eventType);
    const steps = UPCASTERS[eventType] ?? {};

    while (version < target) {
      const step = steps[version];
      if (!step) break; // No registered step — stop at the highest known version for this payload.
      data = step(data);
      version += 1;
    }

    return { payload: data, schemaVersion: version };
  }
}
