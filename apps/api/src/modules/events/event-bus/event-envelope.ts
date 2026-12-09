/**
 * Public Event Contract. Every consumer (in-process today, external tomorrow —
 * GA4/Meta/TikTok/Warehouse/AI/Notification adapters) reads this exact shape,
 * never the raw DB row. `schemaVersion` is always the *current* version after
 * upcasting — consumers never need to know about older wire formats.
 */
export interface EventEnvelope<TPayload = Record<string, unknown>> {
  eventType: string;
  schemaVersion: number;
  occurredAt: string;
  aggregateId: string;
  aggregateType: string;
  payload: TPayload;
  metadata: {
    organizationId: string;
    correlationId?: string;
    causationId?: string;
    domainEventId: string;
    outboxEventId: string;
  };
}

/** Current schema version per event type. Bump here + add an upcaster entry when the
 * payload shape changes; never mutate historical DomainEvent rows. */
export const CURRENT_EVENT_SCHEMA_VERSIONS: Record<string, number> = {
  VisitorCreated: 1,
  SessionStarted: 1,
  TouchpointCreated: 1,
  LeadCreated: 1,
  QuoteCreated: 1,
  QuoteUpdated: 1,
  SaleCompleted: 1,
  InvoiceCreated: 1,
  PaymentReceived: 1,
  OfflineConversionUploaded: 1,
};

export function currentSchemaVersion(eventType: string): number {
  return CURRENT_EVENT_SCHEMA_VERSIONS[eventType] ?? 1;
}
