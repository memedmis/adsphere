import { AttributionConfidenceService } from './attribution-confidence.service';

describe('AttributionConfidenceService', () => {
  const service = new AttributionConfidenceService();

  it.each([
    [{ gclid: 'gclid' }, 100],
    [{ gbraid: 'gbraid' }, 100],
    [{ visitorId: 'visitor' }, 99],
    [{ gaClientId: 'ga' }, 98],
    [{ emailHash: 'email' }, 95],
    [{ sessionId: 'session' }, 80],
    [{ sessionId: 'session', ipAddress: '127.0.0.1' }, 70],
    [{ ipAddress: '127.0.0.1' }, 40],
    [{}, 0],
  ])('calculates confidence for %o', (evidence, expected) => {
    expect(service.calculate(evidence)).toBe(expected);
  });

  describe('explain (confidence breakdown evidence)', () => {
    it('marks every signal as matched=false when there is no evidence', () => {
      const breakdown = service.explain({});
      expect(breakdown.length).toBeGreaterThan(0);
      expect(breakdown.every((signal) => signal.matched === false)).toBe(true);
    });

    it('marks only the present signals as matched, preserving their declared score', () => {
      const breakdown = service.explain({ emailHash: 'hash', visitorId: 'v1' });
      const byName = Object.fromEntries(breakdown.map((s) => [s.signal, s]));

      expect(byName.VerifiedEmail.matched).toBe(true);
      expect(byName.VerifiedEmail.score).toBe(55);
      expect(byName.VisitorId.matched).toBe(true);
      expect(byName.VisitorId.score).toBe(20);
      expect(byName.GAClient.matched).toBe(false);
      expect(byName.Gclid.matched).toBe(false);
    });

    it('is purely additive/explanatory and never mutates the legacy calculate() score', () => {
      const evidence = { gclid: 'abc' };
      const before = service.calculate(evidence);
      service.explain(evidence);
      expect(service.calculate(evidence)).toBe(before);
    });
  });
});
