import { CircuitBreaker, CircuitOpenError, TimeoutError } from './circuit-breaker';

describe('CircuitBreaker', () => {
  it('stays CLOSED while calls succeed', async () => {
    const breaker = new CircuitBreaker({ name: 'test-success' });
    for (let i = 0; i < 10; i++) {
      await breaker.execute(async () => 'ok');
    }
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('opens after reaching the consecutive failure threshold', async () => {
    const breaker = new CircuitBreaker({ name: 'test-open', failureThreshold: 3, openDurationMs: 60_000 });
    const failing = () => Promise.reject(new Error('boom'));

    for (let i = 0; i < 3; i++) {
      await expect(breaker.execute(failing)).rejects.toThrow('boom');
    }

    expect(breaker.getState()).toBe('OPEN');
  });

  it('rejects immediately with CircuitOpenError while OPEN, without invoking the downstream call', async () => {
    const breaker = new CircuitBreaker({ name: 'test-reject', failureThreshold: 1, openDurationMs: 60_000 });
    await expect(breaker.execute(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');

    const downstream = jest.fn().mockResolvedValue('should-not-run');
    await expect(breaker.execute(downstream)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(downstream).not.toHaveBeenCalled();
  });

  it('transitions OPEN -> HALF_OPEN after the cooldown, then CLOSED on a successful probe', async () => {
    const breaker = new CircuitBreaker({
      name: 'test-half-open',
      failureThreshold: 1,
      openDurationMs: 10,
      halfOpenMaxCalls: 1,
    });
    await expect(breaker.execute(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    expect(breaker.getState()).toBe('OPEN');

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(breaker.getState()).toBe('HALF_OPEN');

    await breaker.execute(async () => 'recovered');
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('re-opens on a failed probe while HALF_OPEN', async () => {
    const breaker = new CircuitBreaker({
      name: 'test-half-open-fail',
      failureThreshold: 1,
      openDurationMs: 10,
      halfOpenMaxCalls: 1,
    });
    await expect(breaker.execute(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(breaker.getState()).toBe('HALF_OPEN');

    await expect(breaker.execute(() => Promise.reject(new Error('still-down')))).rejects.toThrow('still-down');
    expect(breaker.getState()).toBe('OPEN');
  });

  it('fails a call that exceeds timeoutMs with a TimeoutError, and counts it as a failure', async () => {
    const breaker = new CircuitBreaker({ name: 'test-timeout', timeoutMs: 20, failureThreshold: 1 });
    const slowCall = () => new Promise((resolve) => setTimeout(() => resolve('too-late'), 200));

    await expect(breaker.execute(slowCall)).rejects.toBeInstanceOf(TimeoutError);
    expect(breaker.getState()).toBe('OPEN');
  });
});
