import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContextData {
  requestId: string;
  correlationId: string;
  traceId: string;
}

/**
 * Lightweight, dependency-free request context (no APM vendor lock-in).
 * Populated once per HTTP request by `RequestContextMiddleware` and readable
 * from anywhere in the call stack — services, repositories, the outbox
 * dispatcher — without threading IDs through every method signature.
 */
const storage = new AsyncLocalStorage<RequestContextData>();

export const RequestContext = {
  run<T>(data: RequestContextData, fn: () => T): T {
    return storage.run(data, fn);
  },
  get(): RequestContextData | undefined {
    return storage.getStore();
  },
  requestId(): string | undefined {
    return storage.getStore()?.requestId;
  },
  correlationId(): string | undefined {
    return storage.getStore()?.correlationId;
  },
  traceId(): string | undefined {
    return storage.getStore()?.traceId;
  },
};
