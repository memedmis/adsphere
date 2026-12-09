import { IdentityType, MatchConfidence } from '@prisma/client';
import {
  addPersonScore,
  MIN_MATCH_SCORE,
  pickBestPersonMatch,
  scoreToConfidence,
} from './matching-engine.util';

describe('matching-engine.util', () => {
  it('maps high scores to EXACT confidence', () => {
    expect(scoreToConfidence(100)).toBe(MatchConfidence.EXACT);
  });

  it('maps click-id scores to HIGH confidence', () => {
    expect(scoreToConfidence(85)).toBe(MatchConfidence.HIGH);
  });

  it('maps session scores to MEDIUM confidence', () => {
    expect(scoreToConfidence(MIN_MATCH_SCORE)).toBe(MatchConfidence.MEDIUM);
  });

  it('picks the highest scoring person', () => {
    const scores = new Map<string, { personId: string; score: number; matchedBy: IdentityType }>();
    addPersonScore(scores, 'p1', IdentityType.GA4_SESSION);
    addPersonScore(scores, 'p2', IdentityType.PHONE);

    expect(pickBestPersonMatch(scores)?.personId).toBe('p2');
  });

  it('ignores scores below threshold', () => {
    const scores = new Map<string, { personId: string; score: number; matchedBy: IdentityType }>();
    addPersonScore(scores, 'p1', IdentityType.IP_ADDRESS);

    expect(pickBestPersonMatch(scores)).toBeNull();
  });
});
