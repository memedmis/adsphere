import {
  RETRY_BACKOFF_MINUTES,
  MAX_DELIVERY_ATTEMPTS,
  isRetryable,
  computeNextRetryAt,
  backoffDelayMs,
} from './retry-policy.util';

describe('retry-policy.util', () => {
  it('exposes the required 1,2,4,8,16,32 minute backoff schedule', () => {
    expect(RETRY_BACKOFF_MINUTES).toEqual([1, 2, 4, 8, 16, 32]);
  });

  it('caps max delivery attempts at 8 (beyond which the job goes to DLQ)', () => {
    expect(MAX_DELIVERY_ATTEMPTS).toBe(8);
  });

  it.each([
    [1, true],
    [7, true],
    [8, false],
    [9, false],
  ])('isRetryable(%i) === %s', (attempt, expected) => {
    expect(isRetryable(attempt)).toBe(expected);
  });

  it.each([
    [1, 1],
    [2, 2],
    [3, 4],
    [4, 8],
    [5, 16],
    [6, 32],
    [7, 32], // beyond the schedule length, holds at the last (largest) step
    [8, 32],
  ])('attempt %i backs off %i minutes', (attempt, minutes) => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const next = computeNextRetryAt(attempt, now);
    expect(next.getTime() - now.getTime()).toBe(minutes * 60_000);
    expect(backoffDelayMs(attempt)).toBe(minutes * 60_000);
  });

  it('never produces a negative or zero step index for attempt 0', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const next = computeNextRetryAt(0, now);
    expect(next.getTime() - now.getTime()).toBe(1 * 60_000);
  });
});
