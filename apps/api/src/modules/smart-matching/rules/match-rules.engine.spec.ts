import { MatchConfidenceBand, MatchDecisionOutcome, MatchSignalKind } from '@prisma/client';
import { evaluateMatch, type PersonMatchContext } from './match-rules.engine';
import { MATCH_THRESHOLDS } from './match-rules.registry';
import type { MatchInputSignals } from '../types/match.types';

describe('match-rules.engine', () => {
  const basePerson: PersonMatchContext = {
    personId: 'person-1',
    primaryPhone: '+905551234567',
    primaryEmail: 'test@example.com',
    displayName: 'Ali Yılmaz',
    firstGclid: 'gclid-123',
    firstLandingUrl: 'https://example.com/services',
    firstUtmCampaign: 'brand-tr',
    gaClientId: 'ga-client-1',
    lastGaSessionId: 'session-abc',
    identityValues: {
      [MatchSignalKind.GCLID]: 'gclid-123',
      [MatchSignalKind.SESSION_ID]: 'session-abc',
    },
    recentWhatsappClickAt: new Date('2026-07-23T16:00:00Z'),
  };

  it('telefon tek başına otomatik eşleşme yapmaz', () => {
    const input: MatchInputSignals = { phone: '+905551234567' };
    const result = evaluateMatch(input, [basePerson]);
    expect(result.outcome).not.toBe(MatchDecisionOutcome.MATCHED);
  });

  it('telefon + gclid yüksek skor üretir ama authenticated context olmadan otomatik MERGE etmez (PENDING_REVIEW)', () => {
    // Safety invariant: score alone is never identity proof for public marketing events.
    // Auto-merge requires CERTAIN-band score AND an explicit authenticatedUser attestation.
    const input: MatchInputSignals = {
      phone: '+905551234567',
      gclid: 'gclid-123',
    };
    const result = evaluateMatch(input, [basePerson]);
    expect(result.score).toBeGreaterThanOrEqual(MATCH_THRESHOLDS.AUTO_MATCH);
    expect(result.outcome).toBe(MatchDecisionOutcome.PENDING_REVIEW);
  });

  it('telefon + gclid ile authenticated context varsa otomatik eşleşme (MATCHED) yapar', () => {
    const input: MatchInputSignals = {
      phone: '+905551234567',
      gclid: 'gclid-123',
      authenticatedUser: true,
    };
    const result = evaluateMatch(input, [basePerson]);
    expect(result.outcome).toBe(MatchDecisionOutcome.MATCHED);
    expect(result.score).toBeGreaterThanOrEqual(MATCH_THRESHOLDS.AUTO_MATCH);
    expect(result.winnerPersonId).toBe('person-1');
  });

  it('düşük skor yeni kişi oluşturur', () => {
    const input: MatchInputSignals = { ipAddress: '1.2.3.4' };
    const result = evaluateMatch(input, [basePerson]);
    expect(result.outcome).toBe(MatchDecisionOutcome.NEW_PERSON);
    expect(result.confidenceBand).toBe(MatchConfidenceBand.NONE);
  });

  it('whatsapp mesaj zamanlaması sinyali ekler', () => {
    const input: MatchInputSignals = {
      phone: '+905551234567',
      gclid: 'gclid-123',
      messageAt: new Date('2026-07-23T16:02:00Z'),
    };
    const result = evaluateMatch(input, [basePerson]);
    const timing = result.evidence.find((e) => e.kind === MatchSignalKind.MESSAGE_TIMING);
    expect(timing?.matched).toBe(true);
  });
});
