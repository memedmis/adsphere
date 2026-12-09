import { MatchConfidence, MatchConfidenceBand, MatchDecisionOutcome, MatchSignalKind } from '@prisma/client';
import {
  MatchCandidate,
  MatchEvaluationResult,
  MatchEvidenceItem,
  MatchInputSignals,
} from '../types/match.types';
import {
  DEFAULT_MATCH_RULES,
  getRuleLabel,
  MATCH_THRESHOLDS,
} from './match-rules.registry';

export interface PersonMatchContext {
  personId: string;
  primaryPhone?: string | null;
  primaryEmail?: string | null;
  displayName?: string | null;
  externalContactId?: string | null;
  firstGclid?: string | null;
  firstLandingUrl?: string | null;
  firstUtmCampaign?: string | null;
  gaClientId?: string | null;
  lastGaSessionId?: string | null;
  identityValues?: Partial<Record<MatchSignalKind, string>>;
  recentWhatsappClickAt?: Date | null;
}

function scoreToBand(score: number): MatchConfidenceBand {
  if (score >= MATCH_THRESHOLDS.CERTAIN) return MatchConfidenceBand.CERTAIN;
  if (score >= MATCH_THRESHOLDS.VERY_HIGH) return MatchConfidenceBand.VERY_HIGH;
  if (score >= MATCH_THRESHOLDS.AUTO_MATCH) return MatchConfidenceBand.POSSIBLE;
  if (score >= MATCH_THRESHOLDS.MIN_SCORE) return MatchConfidenceBand.LOW;
  return MatchConfidenceBand.NONE;
}

function scoreToLegacyConfidence(score: number): MatchConfidence {
  if (score >= MATCH_THRESHOLDS.CERTAIN) return MatchConfidence.EXACT;
  if (score >= MATCH_THRESHOLDS.VERY_HIGH) return MatchConfidence.HIGH;
  if (score >= MATCH_THRESHOLDS.AUTO_MATCH) return MatchConfidence.MEDIUM;
  if (score >= MATCH_THRESHOLDS.MIN_SCORE) return MatchConfidence.LOW;
  return MatchConfidence.LOW;
}

function normalizePath(url?: string | null): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).pathname.toLowerCase();
  } catch {
    return url.split('?')[0]?.toLowerCase();
  }
}

function nameSimilarity(a?: string | null, b?: string | null): number {
  if (!a || !b) return 0;
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) return 0.85;
  const leftParts = new Set(left.split(/\s+/));
  const overlap = right.split(/\s+/).filter((p) => leftParts.has(p)).length;
  if (overlap >= 2) return 0.7;
  if (overlap === 1) return 0.4;
  return 0;
}

function buildEvidenceForPerson(
  input: MatchInputSignals,
  person: PersonMatchContext,
): MatchEvidenceItem[] {
  const evidence: MatchEvidenceItem[] = [];
  const ids = person.identityValues ?? {};

  const add = (
    kind: MatchSignalKind,
    matched: boolean,
    inputValue?: string,
    matchedValue?: string,
    weightOverride?: number,
  ) => {
    const rule = DEFAULT_MATCH_RULES.find((r) => r.kind === kind);
    if (!rule) return;
    if (!matched && !inputValue) return;
    evidence.push({
      kind,
      label: rule.label,
      weight: matched ? (weightOverride ?? rule.weight) : 0,
      inputValue,
      matchedValue,
      matched,
      personId: person.personId,
    });
  };

  if (input.phone) {
    const matched = person.primaryPhone === input.phone || ids[MatchSignalKind.PHONE] === input.phone;
    add(MatchSignalKind.PHONE, matched, input.phone, person.primaryPhone ?? ids[MatchSignalKind.PHONE]);
  }
  if (input.email) {
    const matched = person.primaryEmail === input.email || ids[MatchSignalKind.EMAIL] === input.email;
    add(MatchSignalKind.EMAIL, matched, input.email, person.primaryEmail ?? ids[MatchSignalKind.EMAIL]);
  }
  if (input.gclid) {
    const matched =
      person.firstGclid === input.gclid || ids[MatchSignalKind.GCLID] === input.gclid;
    add(MatchSignalKind.GCLID, matched, input.gclid, person.firstGclid ?? ids[MatchSignalKind.GCLID]);
  }
  if (input.gbraid) add(MatchSignalKind.GBRAID, ids[MatchSignalKind.GBRAID] === input.gbraid, input.gbraid, ids[MatchSignalKind.GBRAID]);
  if (input.wbraid) add(MatchSignalKind.WBRAID, ids[MatchSignalKind.WBRAID] === input.wbraid, input.wbraid, ids[MatchSignalKind.WBRAID]);
  if (input.fbclid) add(MatchSignalKind.FBCLID, ids[MatchSignalKind.FBCLID] === input.fbclid, input.fbclid, ids[MatchSignalKind.FBCLID]);
  if (input.msclkid) add(MatchSignalKind.MSCLKID, ids[MatchSignalKind.MSCLKID] === input.msclkid, input.msclkid, ids[MatchSignalKind.MSCLKID]);
  if (input.yclid) add(MatchSignalKind.YCLID, ids[MatchSignalKind.YCLID] === input.yclid, input.yclid, ids[MatchSignalKind.YCLID]);
  if (input.sessionId) {
    const matched =
      person.lastGaSessionId === input.sessionId || ids[MatchSignalKind.SESSION_ID] === input.sessionId;
    add(MatchSignalKind.SESSION_ID, matched, input.sessionId, person.lastGaSessionId ?? ids[MatchSignalKind.SESSION_ID]);
  }
  if (input.visitorId || input.gaClientId) {
    const gaId = input.gaClientId ?? input.visitorId;
    const matched = person.gaClientId === gaId || ids[MatchSignalKind.VISITOR_ID] === gaId;
    add(MatchSignalKind.VISITOR_ID, Boolean(matched), gaId, person.gaClientId ?? ids[MatchSignalKind.VISITOR_ID]);
  }
  if (input.crmId) add(MatchSignalKind.CRM_ID, ids[MatchSignalKind.CRM_ID] === input.crmId, input.crmId, ids[MatchSignalKind.CRM_ID]);
  if (input.externalContactId) {
    add(
      MatchSignalKind.CUSTOMER_ID,
      person.externalContactId === input.externalContactId,
      input.externalContactId,
      person.externalContactId ?? undefined,
    );
  }
  if (input.landingUrl) {
    const inPath = normalizePath(input.landingUrl);
    const personPath = normalizePath(person.firstLandingUrl);
    add(MatchSignalKind.LANDING_PAGE, Boolean(inPath && personPath && inPath === personPath), inPath, personPath);
  }
  if (input.utmCampaign) {
    add(
      MatchSignalKind.UTM_CAMPAIGN,
      person.firstUtmCampaign === input.utmCampaign,
      input.utmCampaign,
      person.firstUtmCampaign ?? undefined,
    );
  }
  if (input.fingerprint) {
    add(MatchSignalKind.FINGERPRINT, ids[MatchSignalKind.FINGERPRINT] === input.fingerprint, input.fingerprint, ids[MatchSignalKind.FINGERPRINT]);
  }
  if (input.ipAddress) {
    add(MatchSignalKind.IP_ADDRESS, ids[MatchSignalKind.IP_ADDRESS] === input.ipAddress, input.ipAddress, ids[MatchSignalKind.IP_ADDRESS]);
  }

  if (input.displayName && person.displayName) {
    const sim = nameSimilarity(input.displayName, person.displayName);
    if (sim > 0) {
      evidence.push({
        kind: MatchSignalKind.NAME_SIMILARITY,
        label: getRuleLabel(MatchSignalKind.NAME_SIMILARITY),
        weight: Math.round(DEFAULT_MATCH_RULES.find((r) => r.kind === MatchSignalKind.NAME_SIMILARITY)!.weight * sim),
        inputValue: input.displayName,
        matchedValue: person.displayName,
        matched: sim >= 0.7,
        personId: person.personId,
      });
    }
  }

  if (input.messageAt && person.recentWhatsappClickAt) {
    const delta = Math.abs(input.messageAt.getTime() - person.recentWhatsappClickAt.getTime());
    const matched = delta <= MATCH_THRESHOLDS.WHATSAPP_TIMING_WINDOW_MS;
    if (matched || input.messageAt) {
      evidence.push({
        kind: MatchSignalKind.MESSAGE_TIMING,
        label: getRuleLabel(MatchSignalKind.MESSAGE_TIMING),
        weight: matched
          ? DEFAULT_MATCH_RULES.find((r) => r.kind === MatchSignalKind.MESSAGE_TIMING)!.weight
          : 0,
        inputValue: input.messageAt.toISOString(),
        matchedValue: person.recentWhatsappClickAt.toISOString(),
        matched,
        personId: person.personId,
      });
    }
  }

  return evidence;
}

function sumEvidenceScore(evidence: MatchEvidenceItem[]): number {
  const matched = evidence.filter((e) => e.matched && e.weight > 0);
  const total = matched.reduce((sum, e) => sum + e.weight, 0);
  return Math.min(100, total);
}

function countMatchedSignals(evidence: MatchEvidenceItem[]): number {
  return new Set(evidence.filter((e) => e.matched && e.weight > 0).map((e) => e.kind)).size;
}

/** Tek sinyalle (telefon/email/isim) otomatik eşleşmeyi engelle */
function passesSingletonGuard(evidence: MatchEvidenceItem[]): boolean {
  const matched = evidence.filter((e) => e.matched && e.weight > 0);
  if (matched.length === 0) return false;

  const kinds = new Set(matched.map((e) => e.kind));
  if (kinds.size >= 2) return true;

  const only = matched[0];
  const rule = DEFAULT_MATCH_RULES.find((r) => r.kind === only.kind);
  if (rule?.singletonBlocked) return false;

  return kinds.size === 1 && !rule?.singletonBlocked;
}

export function evaluatePersonCandidate(
  input: MatchInputSignals,
  person: PersonMatchContext,
): MatchCandidate {
  const evidence = buildEvidenceForPerson(input, person);
  const score = sumEvidenceScore(evidence);
  const matchedEvidence = evidence.filter((e) => e.matched && e.weight > 0);
  const primary = matchedEvidence.sort((a, b) => b.weight - a.weight)[0];

  return {
    personId: person.personId,
    score,
    signalCount: countMatchedSignals(evidence),
    primarySignal: primary?.kind,
    evidence,
  };
}

export function evaluateMatch(
  input: MatchInputSignals,
  candidates: PersonMatchContext[],
): MatchEvaluationResult {
  const ranked: MatchCandidate[] = candidates
    .map((person) => evaluatePersonCandidate(input, person))
    .filter((c) => c.score >= MATCH_THRESHOLDS.MIN_SCORE)
    .sort((a, b) => b.score - a.score || b.signalCount - a.signalCount);

  const winner = ranked[0];
  const winnerEvidence = winner?.evidence ?? [];

  if (!winner || !passesSingletonGuard(winnerEvidence)) {
    const topScore = winner?.score ?? 0;
    return {
      outcome:
        topScore >= MATCH_THRESHOLDS.MIN_SCORE && topScore < MATCH_THRESHOLDS.AUTO_MATCH
          ? MatchDecisionOutcome.PENDING_REVIEW
          : MatchDecisionOutcome.NEW_PERSON,
      score: topScore,
      confidenceBand: scoreToBand(topScore),
      primarySignal: winner?.primarySignal,
      evidence: winnerEvidence,
      candidates: ranked.slice(0, 5),
      legacyConfidence: scoreToLegacyConfidence(topScore),
      requiresReview: topScore >= MATCH_THRESHOLDS.MIN_SCORE && topScore < MATCH_THRESHOLDS.AUTO_MATCH,
    };
  }

  const band = scoreToBand(winner.score);
  // A score alone is not identity proof. Public marketing events never auto-merge:
  // the caller must attest that this is an authenticated first-party action.
  // Verified-contact support will be added through IdentityLink verification state.
  const autoMatch =
    winner.score >= MATCH_THRESHOLDS.CERTAIN &&
    input.authenticatedUser === true;

  return {
    outcome: autoMatch ? MatchDecisionOutcome.MATCHED : MatchDecisionOutcome.PENDING_REVIEW,
    score: winner.score,
    confidenceBand: band,
    primarySignal: winner.primarySignal,
    evidence: winnerEvidence,
    candidates: ranked.slice(0, 5),
    winnerPersonId: autoMatch ? winner.personId : undefined,
    legacyConfidence: scoreToLegacyConfidence(winner.score),
    requiresReview: !autoMatch,
  };
}
