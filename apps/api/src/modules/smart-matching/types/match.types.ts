import {
  EventSource,
  MatchConfidence,
  MatchConfidenceBand,
  MatchDecisionOutcome,
  MatchEntityType,
  MatchSignalKind,
} from '@prisma/client';

export interface MatchEvidenceItem {
  kind: MatchSignalKind;
  label: string;
  weight: number;
  inputValue?: string;
  matchedValue?: string;
  matched: boolean;
  personId?: string;
  source?: string;
}

export interface MatchCandidate {
  personId: string;
  score: number;
  signalCount: number;
  primarySignal?: MatchSignalKind;
  evidence: MatchEvidenceItem[];
}

export interface MatchInputSignals {
  phone?: string;
  email?: string;
  displayName?: string;
  crmId?: string;
  externalContactId?: string;
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  fbclid?: string;
  msclkid?: string;
  yclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  landingUrl?: string;
  sessionId?: string;
  visitorId?: string;
  gaClientId?: string;
  fingerprint?: string;
  ipAddress?: string;
  country?: string;
  language?: string;
  /** Set only after an authenticated first-party user action. */
  authenticatedUser?: boolean;
  occurredAt?: Date;
  messageAt?: Date;
  whatsappClickAt?: Date;
}

export interface MatchEvaluationResult {
  outcome: MatchDecisionOutcome;
  score: number;
  confidenceBand: MatchConfidenceBand;
  primarySignal?: MatchSignalKind;
  evidence: MatchEvidenceItem[];
  candidates: MatchCandidate[];
  winnerPersonId?: string;
  legacyConfidence: MatchConfidence;
  requiresReview: boolean;
}

export interface PersistMatchDecisionInput {
  organizationId: string;
  personId?: string | null;
  entityType: MatchEntityType;
  entityId?: string | null;
  outcome: MatchDecisionOutcome;
  score: number;
  confidenceBand: MatchConfidenceBand;
  primarySignal?: MatchSignalKind | null;
  evidence: MatchEvidenceItem[];
  candidates?: MatchCandidate[];
  source?: EventSource;
  occurredAt?: Date;
  aiSummary?: string;
}

export const CONFIDENCE_BAND_LABELS: Record<MatchConfidenceBand, string> = {
  CERTAIN: 'Kesin Eşleşme',
  VERY_HIGH: 'Çok Yüksek Olasılık',
  POSSIBLE: 'Olası Eşleşme',
  LOW: 'Düşük Güven',
  NONE: 'Eşleştirme Yapılmadı',
};

export const OUTCOME_LABELS: Record<MatchDecisionOutcome, string> = {
  MATCHED: 'Eşleşti',
  NEW_PERSON: 'Yeni Kişi',
  UNMATCHED: 'Eşleşmedi',
  PENDING_REVIEW: 'İnceleme Bekliyor',
};
