import { Injectable, Logger } from '@nestjs/common';
import {
  EventSource,
  IdentityType,
  MarketingEventType,
  MatchConfidenceBand,
  MatchDecisionOutcome,
  MatchEntityType,
  MatchSignalKind,
  Person,
} from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { PersonRepository } from '@/modules/identity/repositories/person.repository';
import { IdentityLinkRepository } from '@/modules/identity/repositories/identity-link.repository';
import {
  normalizeClickId,
  normalizeCrmId,
  normalizeEmail,
  normalizeFingerprint,
  normalizeIpAddress,
  normalizePhone,
  normalizeSessionId,
  scopedIdentityValue,
} from '@/modules/identity/utils/identity-normalizer.util';
import { MatchDecisionRepository } from '../repositories/match-decision.repository';
import { PersonMatchContext, evaluateMatch } from '../rules/match-rules.engine';
import {
  MatchEvaluationResult,
  MatchInputSignals,
  PersistMatchDecisionInput,
} from '../types/match.types';

export interface SmartMatchRequest {
  organizationId: string;
  entityType: MatchEntityType;
  entityId?: string;
  source?: EventSource;
  occurredAt?: Date;
  signals: MatchInputSignals;
  displayName?: string;
}

export interface SmartMatchResolution {
  person: Person;
  evaluation: MatchEvaluationResult;
  decisionId: string;
  isNew: boolean;
}

@Injectable()
export class SmartMatchingService {
  private readonly logger = new Logger(SmartMatchingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly personRepository: PersonRepository,
    private readonly identityLinkRepository: IdentityLinkRepository,
    private readonly matchDecisionRepository: MatchDecisionRepository,
  ) {}

  async resolve(request: SmartMatchRequest): Promise<SmartMatchResolution> {
    const normalized = this.normalizeSignals(request.signals);
    const occurredAt = request.occurredAt ?? normalized.occurredAt ?? new Date();
    const candidates = await this.loadCandidates(request.organizationId, normalized);

    const evaluation = evaluateMatch(normalized, candidates);
    let person: Person;
    let isNew = false;

    if (evaluation.outcome === MatchDecisionOutcome.MATCHED && evaluation.winnerPersonId) {
      const existing = await this.personRepository.findById(evaluation.winnerPersonId);
      if (!existing) {
        person = await this.createPerson(request.organizationId, normalized, occurredAt, request.displayName);
        isNew = true;
        evaluation.outcome = MatchDecisionOutcome.NEW_PERSON;
      } else {
        person = await this.touchPerson(existing, occurredAt, request.displayName, normalized);
      }
    } else if (evaluation.outcome === MatchDecisionOutcome.PENDING_REVIEW) {
      person = await this.createPerson(request.organizationId, normalized, occurredAt, request.displayName);
      isNew = true;
    } else {
      person = await this.createPerson(request.organizationId, normalized, occurredAt, request.displayName);
      isNew = true;
      evaluation.outcome = MatchDecisionOutcome.NEW_PERSON;
    }

    const decision = await this.persistDecision({
      organizationId: request.organizationId,
      personId: person.id,
      entityType: request.entityType,
      entityId: request.entityId,
      outcome: evaluation.outcome,
      score: evaluation.score,
      confidenceBand: evaluation.confidenceBand,
      primarySignal: evaluation.primarySignal,
      evidence: evaluation.evidence,
      candidates: evaluation.candidates,
      source: request.source,
      occurredAt,
      aiSummary: this.buildAiSummary(evaluation, normalized),
    });

    return { person, evaluation, decisionId: decision.id, isNew };
  }

  async recordDecisionOnly(input: PersistMatchDecisionInput) {
    return this.matchDecisionRepository.create(input);
  }

  buildAiSummary(evaluation: MatchEvaluationResult, signals: MatchInputSignals): string {
    const matched = evaluation.evidence.filter((e) => e.matched && e.weight > 0);
    if (!matched.length) {
      return 'Yeterli eşleşme sinyali bulunamadı. Yeni kişi kaydı oluşturuldu veya inceleme bekliyor.';
    }

    const parts = matched.map((e) => e.label.toLowerCase()).join(', ');
    const pct = evaluation.score;
    const band =
      evaluation.confidenceBand === MatchConfidenceBand.CERTAIN
        ? 'kesin'
        : evaluation.confidenceBand === MatchConfidenceBand.VERY_HIGH
          ? 'çok yüksek olasılıkla'
          : evaluation.confidenceBand === MatchConfidenceBand.POSSIBLE
            ? 'yüksek olasılıkla'
            : 'düşük güvenle';

    let sourceHint = 'bilinmeyen kaynak';
    if (signals.gclid || signals.gbraid || signals.wbraid) sourceHint = 'Google Ads';
    else if (signals.fbclid) sourceHint = 'Meta Ads';
    else if (signals.yclid) sourceHint = 'Yandex';

    return `Bu kişi ${band} ${sourceHint} kanalından gelmiş olabilir. Güven skoru %${pct}. Eşleşme nedeni: ${parts}.`;
  }

  private async persistDecision(input: PersistMatchDecisionInput) {
    return this.matchDecisionRepository.create(input);
  }

  private normalizeSignals(signals: MatchInputSignals): MatchInputSignals {
    return {
      ...signals,
      phone: normalizePhone(signals.phone),
      email: normalizeEmail(signals.email),
      gclid: normalizeClickId(signals.gclid),
      gbraid: normalizeClickId(signals.gbraid),
      wbraid: normalizeClickId(signals.wbraid),
      fbclid: normalizeClickId(signals.fbclid),
      msclkid: normalizeClickId(signals.msclkid),
      yclid: normalizeClickId(signals.yclid),
      crmId: normalizeCrmId(signals.crmId),
      sessionId: normalizeSessionId(signals.sessionId),
      visitorId: normalizeSessionId(signals.visitorId),
      gaClientId: normalizeSessionId(signals.gaClientId),
      fingerprint: signals.fingerprint
        ? scopedIdentityValue('fp', normalizeFingerprint(signals.fingerprint) ?? signals.fingerprint.trim())
        : undefined,
      ipAddress: normalizeIpAddress(signals.ipAddress),
    };
  }

  private async loadCandidates(
    organizationId: string,
    signals: MatchInputSignals,
  ): Promise<PersonMatchContext[]> {
    const orFilters: Array<Record<string, string>> = [];
    if (signals.phone) orFilters.push({ primaryPhone: signals.phone });
    if (signals.email) orFilters.push({ primaryEmail: signals.email });
    if (signals.externalContactId) orFilters.push({ externalContactId: signals.externalContactId });

    const identitySignals: Array<{ type: IdentityType; value: string }> = [];
    const pushId = (type: IdentityType, value?: string) => {
      if (value) identitySignals.push({ type, value });
    };
    pushId(IdentityType.PHONE, signals.phone);
    pushId(IdentityType.EMAIL, signals.email);
    pushId(IdentityType.GCLID, signals.gclid);
    pushId(IdentityType.FBCLID, signals.fbclid);
    pushId(IdentityType.YCLID, signals.yclid);
    pushId(IdentityType.GA4_SESSION, signals.sessionId);
    pushId(IdentityType.FINGERPRINT, signals.fingerprint);
    pushId(IdentityType.IP_ADDRESS, signals.ipAddress);
    pushId(IdentityType.CRM_ID, signals.crmId);
    pushId(IdentityType.CUSTOMER_ID, signals.externalContactId);

    const links = identitySignals.length
      ? await this.identityLinkRepository.findManyBySignals(organizationId, identitySignals)
      : [];

    const personIds = new Set<string>(links.map((l) => l.personId));

    if (orFilters.length) {
      const direct = await this.prisma.person.findMany({
        where: { organizationId, OR: orFilters },
        select: { id: true },
      });
      direct.forEach((p) => personIds.add(p.id));
    }

    if (signals.gclid || signals.sessionId) {
      const events = await this.prisma.marketingEvent.findMany({
        where: {
          organizationId,
          personId: { not: null },
          OR: [
            ...(signals.gclid ? [{ gclid: signals.gclid }] : []),
            ...(signals.sessionId ? [{ sessionId: signals.sessionId }] : []),
          ],
        },
        select: { personId: true },
        take: 10,
      });
      events.forEach((e) => e.personId && personIds.add(e.personId));
    }

    if (!personIds.size) return [];

    const persons = await this.prisma.person.findMany({
      where: { id: { in: [...personIds] } },
    });

    const contexts: PersonMatchContext[] = [];
    for (const person of persons) {
      const personLinks = await this.identityLinkRepository.findManyBySignals(organizationId, [
        ...identitySignals,
      ]);
      const identityValues: Partial<Record<MatchSignalKind, string>> = {};
      for (const link of personLinks.filter((l) => l.personId === person.id)) {
        identityValues[this.identityTypeToSignalKind(link.type)] = link.value;
      }

      let recentWhatsappClickAt: Date | null = null;
      if (signals.phone) {
        const click = await this.prisma.marketingEvent.findFirst({
          where: {
            organizationId,
            phone: signals.phone,
            eventType: MarketingEventType.WHATSAPP_CLICK,
          },
          orderBy: { occurredAt: 'desc' },
          select: { occurredAt: true },
        });
        recentWhatsappClickAt = click?.occurredAt ?? null;
      }

      contexts.push({
        personId: person.id,
        primaryPhone: person.primaryPhone,
        primaryEmail: person.primaryEmail,
        displayName: person.displayName,
        externalContactId: person.externalContactId,
        firstGclid: person.firstGclid,
        firstLandingUrl: person.firstLandingUrl,
        firstUtmCampaign: person.firstUtmCampaign,
        gaClientId: person.gaClientId,
        lastGaSessionId: person.lastGaSessionId,
        identityValues,
        recentWhatsappClickAt,
      });
    }

    return contexts;
  }

  private identityTypeToSignalKind(type: IdentityType): MatchSignalKind {
    const map: Partial<Record<IdentityType, MatchSignalKind>> = {
      [IdentityType.PHONE]: MatchSignalKind.PHONE,
      [IdentityType.EMAIL]: MatchSignalKind.EMAIL,
      [IdentityType.GCLID]: MatchSignalKind.GCLID,
      [IdentityType.FBCLID]: MatchSignalKind.FBCLID,
      [IdentityType.YCLID]: MatchSignalKind.YCLID,
      [IdentityType.GA4_SESSION]: MatchSignalKind.SESSION_ID,
      [IdentityType.FINGERPRINT]: MatchSignalKind.FINGERPRINT,
      [IdentityType.IP_ADDRESS]: MatchSignalKind.IP_ADDRESS,
      [IdentityType.CRM_ID]: MatchSignalKind.CRM_ID,
      [IdentityType.CUSTOMER_ID]: MatchSignalKind.CUSTOMER_ID,
    };
    return map[type] ?? MatchSignalKind.FINGERPRINT;
  }

  private async createPerson(
    organizationId: string,
    signals: MatchInputSignals,
    occurredAt: Date,
    displayName?: string,
  ) {
    return this.personRepository.create({
      organizationId,
      displayName: displayName ?? signals.displayName,
      primaryPhone: signals.phone,
      primaryEmail: signals.email,
      externalContactId: signals.externalContactId,
      firstSeenAt: occurredAt,
      lastSeenAt: occurredAt,
    });
  }

  private async touchPerson(
    person: Person,
    occurredAt: Date,
    displayName?: string,
    signals?: MatchInputSignals,
  ) {
    return this.personRepository.update(person.id, {
      displayName: person.displayName || displayName || signals?.displayName,
      primaryPhone: person.primaryPhone || signals?.phone,
      primaryEmail: person.primaryEmail || signals?.email,
      firstSeenAt:
        !person.firstSeenAt || person.firstSeenAt > occurredAt ? occurredAt : person.firstSeenAt,
      lastSeenAt:
        !person.lastSeenAt || person.lastSeenAt < occurredAt ? occurredAt : person.lastSeenAt,
    });
  }
}
