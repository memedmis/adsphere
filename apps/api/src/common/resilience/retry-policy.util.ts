/**
 * Shared retry/backoff policy for delivery-style workers (offline conversions today,
 * any future outbound provider integration tomorrow).
 *
 * Schedule: 1, 2, 4, 8, 16, 32 minutes — attempts beyond MAX_ATTEMPTS move to DLQ.
 */
export const RETRY_BACKOFF_MINUTES = [1, 2, 4, 8, 16, 32] as const;
export const MAX_DELIVERY_ATTEMPTS = 8;

export function isRetryable(attempt: number): boolean {
  return attempt < MAX_DELIVERY_ATTEMPTS;
}

export function computeNextRetryAt(attempt: number, now: Date = new Date()): Date {
  const stepIndex = Math.min(attempt - 1, RETRY_BACKOFF_MINUTES.length - 1);
  const minutes = RETRY_BACKOFF_MINUTES[Math.max(stepIndex, 0)];
  return new Date(now.getTime() + minutes * 60_000);
}

export function backoffDelayMs(attempt: number): number {
  const stepIndex = Math.min(attempt - 1, RETRY_BACKOFF_MINUTES.length - 1);
  return RETRY_BACKOFF_MINUTES[Math.max(stepIndex, 0)] * 60_000;
}
