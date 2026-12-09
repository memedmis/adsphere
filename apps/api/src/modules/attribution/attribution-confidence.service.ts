import { Injectable } from '@nestjs/common';

export type AttributionEvidence = {
  gclid?: string | null;
  gbraid?: string | null;
  wbraid?: string | null;
  visitorId?: string | null;
  gaClientId?: string | null;
  emailHash?: string | null;
  phoneHash?: string | null;
  sessionId?: string | null;
  ipAddress?: string | null;
};

export type ConfidenceSignal = {
  signal: string;
  score: number;
  matched: boolean;
};

/**
 * Explainable, additive confidence scoring. Every signal that is present
 * contributes its own weight to the final (capped) score, and the full
 * breakdown is persisted alongside the snapshot so a manager can see
 * *why* a score was produced instead of a single opaque number.
 */
const SIGNAL_WEIGHTS: Array<{ key: keyof AttributionEvidence; signal: string; score: number }> = [
  { key: 'gclid', signal: 'Gclid', score: 60 },
  { key: 'gbraid', signal: 'Gbraid', score: 60 },
  { key: 'wbraid', signal: 'Wbraid', score: 60 },
  { key: 'visitorId', signal: 'VisitorId', score: 20 },
  { key: 'gaClientId', signal: 'GAClient', score: 15 },
  { key: 'emailHash', signal: 'VerifiedEmail', score: 55 },
  { key: 'phoneHash', signal: 'VerifiedPhone', score: 50 },
  { key: 'sessionId', signal: 'Session', score: 12 },
  { key: 'ipAddress', signal: 'IpAddress', score: 5 },
];

@Injectable()
export class AttributionConfidenceService {
  /** Legacy single-number score, kept for backward compatibility with existing callers/API. */
  calculate(evidence: AttributionEvidence): number {
    if (evidence.gclid || evidence.gbraid || evidence.wbraid) return 100;
    if (evidence.visitorId) return 99;
    if (evidence.gaClientId) return 98;
    if (evidence.emailHash || evidence.phoneHash) return 95;
    if (evidence.sessionId && evidence.ipAddress) return 70;
    if (evidence.sessionId) return 80;
    if (evidence.ipAddress) return 40;
    return 0;
  }

  /**
   * Full explainable breakdown, e.g.:
   * [{ signal: "VerifiedEmail", score: 55, matched: true }, ...]
   * The sum of matched scores is capped at 100 and is informational only —
   * `calculate()` above remains the source of truth for the stored `confidence` column.
   */
  explain(evidence: AttributionEvidence): ConfidenceSignal[] {
    return SIGNAL_WEIGHTS.map(({ key, signal, score }) => ({
      signal,
      score,
      matched: Boolean(evidence[key]),
    }));
  }
}
