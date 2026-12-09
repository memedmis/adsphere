import { IdentityType, MatchConfidence } from '@prisma/client';

export const MATCH_WEIGHTS: Record<IdentityType, number> = {
  [IdentityType.PHONE]: 100,
  [IdentityType.EMAIL]: 95,
  [IdentityType.CUSTOMER_ID]: 95,
  [IdentityType.CRM_ID]: 90,
  [IdentityType.GCLID]: 85,
  [IdentityType.GBRAID]: 85,
  [IdentityType.WBRAID]: 85,
  [IdentityType.MSCLKID]: 85,
  [IdentityType.TTCLID]: 85,
  [IdentityType.YCLID]: 85,
  [IdentityType.FBCLID]: 85,
  [IdentityType.GA_CLIENT_ID]: 80,
  [IdentityType.VISITOR_ID]: 75,
  [IdentityType.GA4_SESSION]: 60,
  [IdentityType.METRICA_VISITOR]: 55,
  [IdentityType.METRICA_SESSION]: 55,
  [IdentityType.FINGERPRINT]: 50,
  [IdentityType.IP_ADDRESS]: 35,
};

export const MIN_MATCH_SCORE = 50;

export interface MatchSignal {
  type: IdentityType;
  value: string;
  weight: number;
}

export interface PersonMatchScore {
  personId: string;
  score: number;
  matchedBy: IdentityType;
}

export function scoreToConfidence(score: number): MatchConfidence {
  if (score >= MATCH_WEIGHTS[IdentityType.PHONE]) return MatchConfidence.EXACT;
  if (score >= MATCH_WEIGHTS[IdentityType.GCLID]) return MatchConfidence.HIGH;
  if (score >= MIN_MATCH_SCORE) return MatchConfidence.MEDIUM;
  return MatchConfidence.LOW;
}

export function pickBestPersonMatch(scores: Map<string, PersonMatchScore>): PersonMatchScore | null {
  let best: PersonMatchScore | null = null;

  for (const candidate of scores.values()) {
    if (candidate.score < MIN_MATCH_SCORE) continue;
    if (
      !best ||
      candidate.score > best.score ||
      (candidate.score === best.score &&
        MATCH_WEIGHTS[candidate.matchedBy] > MATCH_WEIGHTS[best.matchedBy])
    ) {
      best = candidate;
    }
  }

  return best;
}

export function addPersonScore(
  scores: Map<string, PersonMatchScore>,
  personId: string,
  type: IdentityType,
  multiplier = 1,
) {
  const weight = Math.round(MATCH_WEIGHTS[type] * multiplier);
  const existing = scores.get(personId);

  if (!existing || weight > existing.score) {
    scores.set(personId, { personId, score: weight, matchedBy: type });
    return;
  }

  if (weight === existing.score && MATCH_WEIGHTS[type] > MATCH_WEIGHTS[existing.matchedBy]) {
    scores.set(personId, { personId, score: weight, matchedBy: type });
  }
}
