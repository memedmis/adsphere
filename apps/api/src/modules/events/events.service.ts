import { Injectable, Logger } from '@nestjs/common';
import { EventSource, MarketingEventType, MatchEntityType } from '@prisma/client';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { LeadMatchingService } from '@/modules/identity/services/lead-matching.service';
import { normalizeEmail, normalizePhone } from '@/modules/identity/utils/identity-normalizer.util';
import { MarketingEventRepository } from './repositories/marketing-event.repository';
import { TouchpointRepository } from './repositories/touchpoint.repository';
import { CanonicalPersonService } from '@/modules/identity/services/canonical-person.service';
import { VisitorSessionService } from '@/modules/identity/services/visitor-session.service';
import { IngestEventDto } from './dto/ingest-event.dto';
import { buildEventDedupeKey } from './utils/event-dedupe.util';
import { DomainEventService } from './domain-event.service';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly leadMatching: LeadMatchingService,
    private readonly marketingEventRepository: MarketingEventRepository,
    private readonly touchpointRepository: TouchpointRepository,
    private readonly canonicalPersonService: CanonicalPersonService,
    private readonly visitorSessionService: VisitorSessionService,
    private readonly domainEvents: DomainEventService,
  ) {}

  async ingest(organizationId: string, dto: IngestEventDto, userId?: string) {
    if (userId) {
      await this.organizationAccess.verifyAccess(organizationId, userId);
    }
    return this.processLeadEvent(organizationId, dto);
  }

  async ingestBatch(organizationId: string, events: IngestEventDto[], userId?: string) {
    if (userId) {
      await this.organizationAccess.verifyAccess(organizationId, userId);
    }
    const results: unknown[] = [];
    const errors: Array<{ index: number; message: string }> = [];

    for (const [index, event] of events.entries()) {
      try {
        results.push(await this.processLeadEvent(organizationId, event));
      } catch (error) {
        // One malformed event must not drop the rest of the batch.
        const message = error instanceof Error ? error.message : 'Event ingest failed';
        this.logger.warn(`Batch event ${index} failed org=${organizationId}: ${message}`);
        errors.push({ index, message });
      }
    }

    return { ingested: results.length, failed: errors.length, results, errors };
  }

  /** Shared lead pipeline for GTM/webhook and email ingestion. */
  async processLeadEvent(organizationId: string, dto: IngestEventDto) {
    return this.processEvent(organizationId, dto);
  }

  async listRecent(organizationId: string, userId: string, limit = 50) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.marketingEventRepository.listByOrganization(organizationId, limit);
  }

  private async processEvent(organizationId: string, dto: IngestEventDto) {
    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();
    const phone = normalizePhone(dto.phone);
    const email = normalizeEmail(dto.email);

    const dedupeKey = buildEventDedupeKey({
      source: dto.source,
      eventType: dto.eventType,
      eventId: dto.eventId,
      occurredAt: dto.occurredAt,
      sessionId: dto.sessionId,
      visitorId: dto.visitorId,
      phone,
      email,
      landingUrl: dto.landingUrl,
      gclid: dto.gclid,
    });

    const resolved = await this.leadMatching.resolvePerson({
      organizationId,
      phone,
      email,
      gclid: dto.gclid,
      yclid: dto.yclid,
      fbclid: dto.fbclid,
      sessionId: dto.sessionId ?? this.readPayloadString(dto.payload, 'sessionId'),
      visitorId: dto.visitorId ?? this.readPayloadString(dto.payload, 'visitorId'),
      crmId: dto.crmId ?? this.readPayloadString(dto.payload, 'crmId'),
      metricaSessionId:
        dto.metricaSessionId ?? this.readPayloadString(dto.payload, 'metricaSessionId'),
      clarityUserId:
        dto.clarityUserId ?? this.readPayloadString(dto.payload, 'clarityUserId', 'userId'),
      fingerprint: dto.fingerprint ?? this.readPayloadString(dto.payload, 'fingerprint'),
      ipAddress: dto.ipAddress ?? this.readPayloadString(dto.payload, 'ipAddress'),
      utmSource: dto.utmSource,
      utmMedium: dto.utmMedium,
      utmCampaign: dto.utmCampaign,
      utmContent: dto.utmContent,
      utmTerm: dto.utmTerm,
      landingUrl: dto.landingUrl,
      displayName: dto.displayName,
      source: dto.source,
      occurredAt,
      entityType: MatchEntityType.MARKETING_EVENT,
    });

    const { person, confidence, matchScore, decisionId, evidence, aiSummary } = resolved;

    const { event, duplicate } = await this.marketingEventRepository.createIdempotent({
      organizationId,
      personId: person.id,
      source: dto.source,
      eventType: dto.eventType,
      dedupeKey,
      occurredAt,
      sessionId: dto.sessionId,
      visitorId: dto.visitorId,
      gclid: dto.gclid,
      gbraid: dto.gbraid,
      wbraid: dto.wbraid,
      msclkid: dto.msclkid,
      ttclid: dto.ttclid,
      gaClientId: dto.gaClientId,
      yclid: dto.yclid,
      fbclid: dto.fbclid,
      utmSource: dto.utmSource,
      utmMedium: dto.utmMedium,
      utmCampaign: dto.utmCampaign,
      utmContent: dto.utmContent,
      utmTerm: dto.utmTerm,
      landingUrl: dto.landingUrl,
      referrer: dto.referrer,
      phone,
      email,
      payload: dto.payload,
      matchConfidence: confidence,
    });

    if (duplicate) {
      // The original ingest already created the touchpoint/timeline entry and
      // applied canonical attribution — do not repeat side effects.
      return {
        eventId: event.id,
        personId: event.personId ?? person.id,
        duplicate: true,
        matchConfidence: confidence,
        matchScore,
        decisionId,
      };
    }

    const identity = await this.visitorSessionService.capture({
      organizationId,
      personId: person.id,
      anonymousId: dto.visitorId,
      sessionId: dto.sessionId,
      occurredAt,
      gaClientId: dto.gaClientId,
      gclid: dto.gclid,
      gbraid: dto.gbraid,
      wbraid: dto.wbraid,
      msclkid: dto.msclkid,
      fbclid: dto.fbclid,
      ttclid: dto.ttclid,
      fingerprint: dto.fingerprint,
      landingPage: dto.landingUrl,
      referrer: dto.referrer,
      ip: dto.ipAddress,
    });

    const title = this.buildTitle(dto);
    const description = this.buildDescription(dto);

    const touchpoint = await this.touchpointRepository.create({
      organizationId,
      personId: person.id,
      marketingEventId: event.id,
      visitorId: identity.visitor?.id,
      sessionId: identity.session?.id,
      source: dto.source,
      eventType: dto.eventType,
      title,
      description,
      occurredAt,
      metadata: {
        utmCampaign: dto.utmCampaign,
        landingUrl: dto.landingUrl,
        matchConfidence: confidence,
        matchScore,
        decisionId,
        evidence,
        aiSummary,
      },
    });

    await this.canonicalPersonService.applyFromTouch(
      person.id,
      this.canonicalPersonService.snapshotFromMarketingEvent(event),
    );
    await this.domainEvents.record({
      organizationId,
      aggregateType: 'MarketingEvent',
      aggregateId: event.id,
      eventType: dto.eventType === MarketingEventType.SESSION_START ? 'SessionStarted' : 'TouchpointCreated',
      payload: { personId: person.id, touchpointId: touchpoint.id, source: dto.source },
      idempotencyKey: `marketing-event:${event.id}`,
      occurredAt,
    });

    return {
      eventId: event.id,
      personId: person.id,
      touchpointId: touchpoint.id,
      duplicate: false,
      matchConfidence: confidence,
      matchScore,
      decisionId,
      evidence,
      aiSummary,
    };
  }

  private buildTitle(dto: IngestEventDto) {
    const base = this.leadMatching.eventTypeLabel(dto.eventType);
    if (dto.landingUrl) {
      try {
        const path = new URL(dto.landingUrl).pathname;
        return `${base} — ${path}`;
      } catch {
        return `${base} — ${dto.landingUrl}`;
      }
    }
    return base;
  }

  private buildDescription(dto: IngestEventDto) {
    const parts: string[] = [];
    if (dto.utmSource) parts.push(`Kaynak: ${dto.utmSource}`);
    if (dto.utmMedium) parts.push(`Ortam: ${dto.utmMedium}`);
    if (dto.utmCampaign) parts.push(`Kampanya: ${dto.utmCampaign}`);
    if (dto.referrer) parts.push(`Referrer: ${dto.referrer}`);
    return parts.length ? parts.join(' · ') : undefined;
  }

  private readPayloadString(
    payload: Record<string, unknown> | undefined,
    ...keys: string[]
  ): string | undefined {
    if (!payload) return undefined;
    for (const key of keys) {
      const value = payload[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return undefined;
  }
}
