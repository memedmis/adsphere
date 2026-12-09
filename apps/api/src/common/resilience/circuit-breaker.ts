import { Logger } from '@nestjs/common';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold?: number;
  openDurationMs?: number;
  halfOpenMaxCalls?: number;
  timeoutMs?: number;
}

export class CircuitOpenError extends Error {
  constructor(name: string) {
    super(`Circuit "${name}" is OPEN — call rejected without hitting downstream provider`);
    this.name = 'CircuitOpenError';
  }
}

export class TimeoutError extends Error {
  constructor(name: string, timeoutMs: number) {
    super(`Call "${name}" timed out after ${timeoutMs}ms`);
    this.name = 'TimeoutError';
  }
}

/**
 * Minimal, dependency-free Circuit Breaker + Timeout wrapper for outbound calls
 * (offline conversion uploads today). Deliberately simple: no external package,
 * no network install required, fully unit-testable.
 *
 * States: CLOSED -> (N consecutive failures) -> OPEN -> (after cooldown) -> HALF_OPEN
 * -> (success) -> CLOSED | (failure) -> OPEN
 */
export class CircuitBreaker {
  private readonly logger: Logger;
  private readonly name: string;
  private state: CircuitState = 'CLOSED';
  private consecutiveFailures = 0;
  private openedAt = 0;
  private halfOpenCallsInFlight = 0;

  private readonly failureThreshold: number;
  private readonly openDurationMs: number;
  private readonly halfOpenMaxCalls: number;
  private readonly timeoutMs: number;

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name;
    this.logger = new Logger(`CircuitBreaker:${options.name}`);
    this.failureThreshold = options.failureThreshold ?? 5;
    this.openDurationMs = options.openDurationMs ?? 30_000;
    this.halfOpenMaxCalls = options.halfOpenMaxCalls ?? 1;
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  getState(): CircuitState {
    if (this.state === 'OPEN' && Date.now() - this.openedAt >= this.openDurationMs) {
      this.state = 'HALF_OPEN';
      this.halfOpenCallsInFlight = 0;
    }
    return this.state;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    const state = this.getState();

    if (state === 'OPEN') {
      throw new CircuitOpenError(this.name);
    }

    if (state === 'HALF_OPEN') {
      if (this.halfOpenCallsInFlight >= this.halfOpenMaxCalls) {
        throw new CircuitOpenError(this.name);
      }
      this.halfOpenCallsInFlight += 1;
    }

    try {
      const result = await this.withTimeout(fn);
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private async withTimeout<T>(fn: () => Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TimeoutError(this.name, this.timeoutMs)), this.timeoutMs);
    });
    try {
      return await Promise.race([fn(), timeout]);
    } finally {
      clearTimeout(timer!);
    }
  }

  private onSuccess() {
    this.consecutiveFailures = 0;
    if (this.state !== 'CLOSED') {
      this.logger.log(`Circuit closing after successful probe (was ${this.state})`);
    }
    this.state = 'CLOSED';
  }

  private onFailure() {
    this.consecutiveFailures += 1;
    if (this.state === 'HALF_OPEN' || this.consecutiveFailures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedAt = Date.now();
      this.logger.warn(
        `Circuit OPEN after ${this.consecutiveFailures} consecutive failures — cooling down ${this.openDurationMs}ms`,
      );
    }
  }
}
