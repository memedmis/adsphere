import { Inject, Injectable, forwardRef } from '@nestjs/common';
import {
  EventSource,
  IdentityType,
  MatchConfidence,
  MarketingEventType,
  MatchEntityType,
  PaymentStatus,
  Person,
  QuoteStatus,
} from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { PersonRepository } from '../repositories/person.repository';
import { IdentityLinkRepository } from '../repositories/identity-link.repository';
import {
  normalizeClickId,
  normalizeCrmId,
  normalizeEmail,
  normalizeFingerprint,
  normalizeIpAddress,
  normalizePhone,
  normalizeSessionId,
  scopedIdentityValue,
} from '../utils/identity-normalizer.util';
import {
  addPersonScore,
  MatchSignal,
  pickBestPersonMatch,
  scoreToConfidence,
} from '../utils/matching-engine.util';
import { SmartMatchingService } from '@/modules/smart-matching/services/smart-matching.service';
import type { MatchEvidenceItem } from '@/modules/smart-matching/types/match.types';

export interface MatchIdentifiers {
  organizationId: string;
  phone?: string | null;
  email?: string | null;
  externalContactId?: string | null;
  crmId?: string | null;
  gclid?: string | null;
  gbraid?: string | null;
  wbraid?: string | null;
  fbclid?: string | null;
  msclkid?: string | null;
  yclid?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  landingUrl?: string | null;
  sessionId?: string | null;
  visitorId?: string | null;
  metricaSessionId?: string | null;
  clarityUserId?: string | null;
  fingerprint?: string | null;
  ipAddress?: string | null;
  displayName?: string | null;
  source?: EventSource;
  occurredAt?: Date;
  entityType?: MatchEntityType;
  entityId?: string;
  country?: string | null;
  language?: string | null;
  messageAt?: Date;
}

export interface ResolvedPerson {
  person: Person;
  confidence: MatchConfidence;
  isNew: boolean;
  matchScore?: number;
  matchedBy?: IdentityType;
  decisionId?: string;
  evidence?: MatchEvidenceItem[];
  aiSummary?: string;
}

@Injectable()
export class LeadMatchingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly personRepository: PersonRepository,
    private readonly identityLinkRepository: IdentityLinkRepository,
    @Inject(forwardRef(() => SmartMatchingService))
    private readonly smartMatchingService: SmartMatchingService,
  ) {}

  async resolvePerson(input: MatchIdentifiers): Promise<ResolvedPerson> {
    const normalized = this.normalizeInput(input);
    const occurredAt = input.occurredAt ?? new Date();

    try {
      const smart = await this.smartMatchingService.resolve({
        organizationId: input.organizationId,
        entityType: input.entityType ?? MatchEntityType.MARKETING_EVENT,
        entityId: input.entityId,
        source: input.source,
        occurredAt,
        displayName: input.displayName ?? undefined,
        signals: {
          phone: normalized.phone,
          email: normalized.email,
          displayName: input.displayName ?? undefined,
          crmId: normalized.crmId,
          externalContactId: normalized.contactId,
          gclid: normalized.gclid,
          gbraid: input.gbraid ?? undefined,
          wbraid: input.wbraid ?? undefined,
          fbclid: normalized.fbclid,
          msclkid: input.msclkid ?? undefined,
          yclid: normalized.yclid,
          utmSource: input.utmSource ?? undefined,
          utmMedium: input.utmMedium ?? undefined,
          utmCampaign: input.utmCampaign ?? undefined,
          utmContent: input.utmContent ?? undefined,
          utmTerm: input.utmTerm ?? undefined,
          landingUrl: input.landingUrl ?? undefined,
          sessionId: normalized.sessionId,
          visitorId: normalized.visitorId,
          gaClientId: input.visitorId ?? undefined,
          fingerprint: normalized.fingerprint,
          ipAddress: normalized.ipAddress,
          country: input.country ?? undefined,
          language: input.language ?? undefined,
          occurredAt,
          messageAt: input.messageAt,
        },
      });

      await this.attachIdentifiers(smart.person.id, input.organizationId, normalized, input.source);

      return {
        person: smart.person,
        confidence: smart.evaluation.legacyConfidence,
        isNew: smart.isNew,
        matchScore: smart.evaluation.score,
        matchedBy: smart.evaluation.primarySignal
          ? this.signalKindToIdentityType(smart.evaluation.primarySignal)
          : undefined,
        decisionId: smart.decisionId,
        evidence: smart.evaluation.evidence.filter((e) => e.matched),
        aiSummary: this.smartMatchingService.buildAiSummary(smart.evaluation, {
          phone: normalized.phone,
          gclid: normalized.gclid,
          fbclid: normalized.fbclid,
        }),
      };
    } catch (err) {
      // Smart engine başarısız olursa legacy yedek
      return this.resolvePersonLegacy(input, normalized, occurredAt);
    }
  }

  private async resolvePersonLegacy(
    input: MatchIdentifiers,
    normalized: NormalizedMatchIdentifiers,
    occurredAt: Date,
  ): Promise<ResolvedPerson> {
    const signals = this.buildSignals(normalized, input.source);
    const scores = new Map<string, { personId: string; score: number; matchedBy: IdentityType }>();

    await this.scoreIdentityLinks(input.organizationId, signals, scores);
    await this.scoreDirectPersonLookup(input.organizationId, normalized, scores);
    await this.scoreMarketingEventFallback(input.organizationId, normalized, scores);

    const winner = pickBestPersonMatch(scores);
    if (winner) {
      const personRecord = await this.personRepository.findById(winner.personId);
      if (personRecord) {
        const person = await this.touchPerson(
          personRecord,
          occurredAt,
          input.displayName,
          normalized.phone,
          normalized.email,
        );
        await this.attachIdentifiers(person.id, input.organizationId, normalized, input.source);
        return {
          person,
          confidence: scoreToConfidence(winner.score),
          isNew: false,
          matchScore: winner.score,
          matchedBy: winner.matchedBy,
        };
      }
    }

    const person = await this.personRepository.create({
      organizationId: input.organizationId,
      displayName: input.displayName ?? undefined,
      primaryPhone: normalized.phone,
      primaryEmail: normalized.email,
      externalContactId: normalized.contactId,
      firstSeenAt: occurredAt,
      lastSeenAt: occurredAt,
    });

    await this.attachIdentifiers(person.id, input.organizationId, normalized, input.source);

    return {
      person,
      confidence: MatchConfidence.EXACT,
      isNew: true,
      matchScore: undefined,
      matchedBy: undefined,
    };
  }

  async attachIdentifiers(
    personId: string,
    organizationId: string,
    ids: NormalizedMatchIdentifiers,
    source?: EventSource,
  ) {
    const entries: Array<{ type: IdentityType; value: string; confidence: MatchConfidence }> = [];

    if (ids.phone) entries.push({ type: IdentityType.PHONE, value: ids.phone, confidence: MatchConfidence.EXACT });
    if (ids.email) entries.push({ type: IdentityType.EMAIL, value: ids.email, confidence: MatchConfidence.EXACT });
    if (ids.contactId) {
      entries.push({ type: IdentityType.CUSTOMER_ID, value: ids.contactId, confidence: MatchConfidence.EXACT });
    }
    if (ids.crmId) entries.push({ type: IdentityType.CRM_ID, value: ids.crmId, confidence: MatchConfidence.HIGH });
    if (ids.gclid) entries.push({ type: IdentityType.GCLID, value: ids.gclid, confidence: MatchConfidence.HIGH });
    if (ids.yclid) entries.push({ type: IdentityType.YCLID, value: ids.yclid, confidence: MatchConfidence.HIGH });
    if (ids.fbclid) entries.push({ type: IdentityType.FBCLID, value: ids.fbclid, confidence: MatchConfidence.HIGH });
    if (ids.sessionId) {
      entries.push({ type: IdentityType.GA4_SESSION, value: ids.sessionId, confidence: MatchConfidence.MEDIUM });
    }
    if (ids.visitorId) {
      entries.push({
        type: IdentityType.METRICA_VISITOR,
        value: ids.visitorId,
        confidence: MatchConfidence.MEDIUM,
      });
    }
    if (ids.metricaSessionId) {
      entries.push({
        type: IdentityType.METRICA_SESSION,
        value: ids.metricaSessionId,
        confidence: MatchConfidence.MEDIUM,
      });
    }
    if (ids.fingerprint) {
      entries.push({
        type: IdentityType.FINGERPRINT,
        value: ids.fingerprint,
        confidence: MatchConfidence.MEDIUM,
      });
    }
    if (ids.clarityUserId) {
      entries.push({
        type: IdentityType.FINGERPRINT,
        value: ids.clarityUserId,
        confidence: MatchConfidence.MEDIUM,
      });
    }
    if (ids.ipAddress) {
      entries.push({
        type: IdentityType.IP_ADDRESS,
        value: ids.ipAddress,
        confidence: MatchConfidence.LOW,
      });
    }

    for (const entry of entries) {
      await this.identityLinkRepository.upsert({
        organizationId,
        personId,
        type: entry.type,
        value: entry.value,
        confidence: entry.confidence,
        source,
      });
    }
  }

  async refreshPersonQuoteTotals(personId: string) {
    const quotes = await this.prisma.quote.findMany({ where: { personId } });
    const totalQuoteAmount = quotes.reduce((sum, q) => sum + q.amount, 0);
    const totalApprovedAmount = quotes
      .filter((q) => q.status === QuoteStatus.APPROVED)
      .reduce((sum, q) => sum + q.amount - q.discount, 0);
    return this.personRepository.update(personId, { totalQuoteAmount, totalApprovedAmount });
  }

  async refreshPersonPaymentTotals(personId: string) {
    const payments = await this.prisma.payment.findMany({
      where: { personId, status: PaymentStatus.COMPLETED },
    });
    const totalPaidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    return this.personRepository.update(personId, { totalPaidAmount });
  }

  private normalizeInput(input: MatchIdentifiers): NormalizedMatchIdentifiers {
    const phone = normalizePhone(input.phone);
    const email = normalizeEmail(input.email);
    const contactId = input.externalContactId?.trim() || undefined;
    const crmId = normalizeCrmId(input.crmId);
    const gclid = normalizeClickId(input.gclid);
    const yclid = normalizeClickId(input.yclid);
    const fbclid = normalizeClickId(input.fbclid);
    const sessionId = normalizeSessionId(input.sessionId);
    const visitorId = normalizeSessionId(input.visitorId);
    const metricaSessionId = normalizeSessionId(input.metricaSessionId);
    const clarityUserId = input.clarityUserId
      ? scopedIdentityValue('clarity', normalizeFingerprint(input.clarityUserId) ?? input.clarityUserId.trim())
      : undefined;
    const fingerprint = input.fingerprint
      ? scopedIdentityValue('fp', normalizeFingerprint(input.fingerprint) ?? input.fingerprint.trim())
      : undefined;
    const ipAddress = normalizeIpAddress(input.ipAddress);

    return {
      phone,
      email,
      contactId,
      crmId,
      gclid,
      yclid,
      fbclid,
      sessionId,
      visitorId: visitorId
        ? input.source === EventSource.YANDEX_METRICA
          ? scopedIdentityValue('metrica', visitorId)
          : scopedIdentityValue('ga4', visitorId)
        : undefined,
      metricaSessionId: metricaSessionId
        ? scopedIdentityValue('metrica-session', metricaSessionId)
        : undefined,
      clarityUserId,
      fingerprint,
      ipAddress,
    };
  }

  private buildSignals(normalized: NormalizedMatchIdentifiers, source?: EventSource): MatchSignal[] {
    const signals: MatchSignal[] = [];
    const push = (type: IdentityType, value?: string) => {
      if (!value) return;
      signals.push({ type, value, weight: 0 });
    };

    push(IdentityType.PHONE, normalized.phone);
    push(IdentityType.EMAIL, normalized.email);
    push(IdentityType.CUSTOMER_ID, normalized.contactId);
    push(IdentityType.CRM_ID, normalized.crmId);
    push(IdentityType.GCLID, normalized.gclid);
    push(IdentityType.YCLID, normalized.yclid);
    push(IdentityType.FBCLID, normalized.fbclid);
    push(IdentityType.GA4_SESSION, normalized.sessionId);
    push(IdentityType.METRICA_VISITOR, normalized.visitorId);
    push(IdentityType.METRICA_SESSION, normalized.metricaSessionId);
    push(IdentityType.FINGERPRINT, normalized.fingerprint);
    push(IdentityType.FINGERPRINT, normalized.clarityUserId);
    push(IdentityType.IP_ADDRESS, normalized.ipAddress);

    if (source === EventSource.CLARITY && normalized.visitorId && !normalized.clarityUserId) {
      push(IdentityType.FINGERPRINT, scopedIdentityValue('clarity', normalized.visitorId.replace(/^ga4:/, '')));
    }

    return signals;
  }

  private async scoreIdentityLinks(
    organizationId: string,
    signals: MatchSignal[],
    scores: Map<string, { personId: string; score: number; matchedBy: IdentityType }>,
  ) {
    const links = await this.identityLinkRepository.findManyBySignals(organizationId, signals);
    for (const link of links) {
      addPersonScore(scores, link.personId, link.type);
    }
  }

  private async scoreDirectPersonLookup(
    organizationId: string,
    normalized: NormalizedMatchIdentifiers,
    scores: Map<string, { personId: string; score: number; matchedBy: IdentityType }>,
  ) {
    const or: Array<Record<string, string>> = [];
    if (normalized.phone) or.push({ primaryPhone: normalized.phone });
    if (normalized.email) or.push({ primaryEmail: normalized.email });
    if (normalized.contactId) or.push({ externalContactId: normalized.contactId });
    if (!or.length) return;

    const persons = await this.prisma.person.findMany({
      where: { organizationId, OR: or },
      select: { id: true, primaryPhone: true, primaryEmail: true, externalContactId: true },
    });

    for (const person of persons) {
      if (normalized.phone && person.primaryPhone === normalized.phone) {
        addPersonScore(scores, person.id, IdentityType.PHONE, 0.98);
      }
      if (normalized.email && person.primaryEmail === normalized.email) {
        addPersonScore(scores, person.id, IdentityType.EMAIL, 0.98);
      }
      if (normalized.contactId && person.externalContactId === normalized.contactId) {
        addPersonScore(scores, person.id, IdentityType.CUSTOMER_ID, 0.98);
      }
    }
  }

  private async scoreMarketingEventFallback(
    organizationId: string,
    normalized: NormalizedMatchIdentifiers,
    scores: Map<string, { personId: string; score: number; matchedBy: IdentityType }>,
  ) {
    const clickFilters: Array<{
      gclid?: string;
      yclid?: string;
      fbclid?: string;
      type: IdentityType;
    }> = [];

    if (normalized.gclid) clickFilters.push({ gclid: normalized.gclid, type: IdentityType.GCLID });
    if (normalized.yclid) clickFilters.push({ yclid: normalized.yclid, type: IdentityType.YCLID });
    if (normalized.fbclid) clickFilters.push({ fbclid: normalized.fbclid, type: IdentityType.FBCLID });

    for (const filter of clickFilters) {
      const event = await this.prisma.marketingEvent.findFirst({
        where: {
          organizationId,
          personId: { not: null },
          ...(filter.gclid ? { gclid: filter.gclid } : {}),
          ...(filter.yclid ? { yclid: filter.yclid } : {}),
          ...(filter.fbclid ? { fbclid: filter.fbclid } : {}),
        },
        orderBy: { occurredAt: 'desc' },
        select: { personId: true },
      });
      if (event?.personId) {
        addPersonScore(scores, event.personId, filter.type, 0.92);
      }
    }

    if (normalized.sessionId) {
      const event = await this.prisma.marketingEvent.findFirst({
        where: {
          organizationId,
          personId: { not: null },
          sessionId: normalized.sessionId,
        },
        orderBy: { occurredAt: 'desc' },
        select: { personId: true },
      });
      if (event?.personId) {
        addPersonScore(scores, event.personId, IdentityType.GA4_SESSION, 0.9);
      }
    }

    if (normalized.visitorId) {
      const rawVisitor = normalized.visitorId.replace(/^(ga4|metrica):/, '');
      const event = await this.prisma.marketingEvent.findFirst({
        where: {
          organizationId,
          personId: { not: null },
          visitorId: rawVisitor,
        },
        orderBy: { occurredAt: 'desc' },
        select: { personId: true },
      });
      if (event?.personId) {
        addPersonScore(scores, event.personId, IdentityType.METRICA_VISITOR, 0.88);
      }
    }
  }

  private async touchPerson(
    person: Person,
    occurredAt: Date,
    displayName?: string | null,
    phone?: string,
    email?: string,
  ) {
    return this.personRepository.update(person.id, {
      displayName: person.displayName || displayName || undefined,
      primaryPhone: person.primaryPhone || phone,
      primaryEmail: person.primaryEmail || email,
      firstSeenAt:
        !person.firstSeenAt || person.firstSeenAt > occurredAt ? occurredAt : person.firstSeenAt,
      lastSeenAt:
        !person.lastSeenAt || person.lastSeenAt < occurredAt ? occurredAt : person.lastSeenAt,
    });
  }

  private signalKindToIdentityType(kind: string): IdentityType | undefined {
    const map: Record<string, IdentityType> = {
      PHONE: IdentityType.PHONE,
      EMAIL: IdentityType.EMAIL,
      GCLID: IdentityType.GCLID,
      GBRAID: IdentityType.GBRAID,
      WBRAID: IdentityType.WBRAID,
      MSCLKID: IdentityType.MSCLKID,
      TTCLID: IdentityType.TTCLID,
      FBCLID: IdentityType.FBCLID,
      YCLID: IdentityType.YCLID,
      SESSION_ID: IdentityType.GA4_SESSION,
      VISITOR_ID: IdentityType.METRICA_VISITOR,
      GA4_CLIENT_ID: IdentityType.GA_CLIENT_ID,
      FINGERPRINT: IdentityType.FINGERPRINT,
      IP_ADDRESS: IdentityType.IP_ADDRESS,
      CRM_ID: IdentityType.CRM_ID,
      CUSTOMER_ID: IdentityType.CUSTOMER_ID,
    };
    return map[kind];
  }

  eventTypeLabel(eventType: MarketingEventType): string {
    const labels: Record<MarketingEventType, string> = {
      AD_CLICK: 'Reklam tıklaması',
      SESSION_START: 'Oturum başladı',
      PAGE_VIEW: 'Sayfa görüntüleme',
      SCROLL: 'Scroll',
      CTA_CLICK: 'CTA tıklaması',
      WHATSAPP_CLICK: 'WhatsApp tıklaması',
      PHONE_CLICK: 'Telefon tıklaması',
      FORM_START: 'Form başlatıldı',
      FORM_SUBMIT: 'Form gönderildi',
      LEAD_CREATED: 'Lead oluşturuldu',
      QUOTE_CREATED: 'Teklif oluşturuldu',
      QUOTE_UPDATED: 'Teklif güncellendi',
      QUOTE_APPROVED: 'Teklif onaylandı',
      QUOTE_REJECTED: 'Teklif reddedildi',
      QUOTE_CANCELLED: 'Teklif iptal edildi',
      PAYMENT_RECEIVED: 'Ödeme alındı',
      SALE_COMPLETED: 'Satış tamamlandı',
      INVOICE_CREATED: 'Fatura oluşturuldu',
      OFFLINE_CONVERSION_UPLOADED: 'Offline dönüşüm yüklendi',
      CUSTOM: 'Olay',
    };
    return labels[eventType] ?? eventType;
  }
}

interface NormalizedMatchIdentifiers {
  phone?: string;
  email?: string;
  contactId?: string;
  crmId?: string;
  gclid?: string;
  yclid?: string;
  fbclid?: string;
  sessionId?: string;
  visitorId?: string;
  metricaSessionId?: string;
  clarityUserId?: string;
  fingerprint?: string;
  ipAddress?: string;
}
