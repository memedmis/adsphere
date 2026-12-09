import { EventUpcasterService } from './event-upcaster';
import { CURRENT_EVENT_SCHEMA_VERSIONS, currentSchemaVersion } from './event-envelope';

describe('EventUpcasterService', () => {
  it('returns the payload unchanged when it is already at the current schema version', () => {
    const service = new EventUpcasterService();
    const result = service.upcast('__TestEventNoop__', 1, { foo: 'bar' });
    expect(result).toEqual({ payload: { foo: 'bar' }, schemaVersion: 1 });
  });

  it('walks a v1 payload forward through registered upcast steps to the current version', () => {
    const eventType = '__TestEventMultiStep__';
    CURRENT_EVENT_SCHEMA_VERSIONS[eventType] = 3;

    const service = new EventUpcasterService();
    service.register(eventType, 1, (payload) => ({ ...payload, currency: payload.currency ?? 'TRY' }));
    service.register(eventType, 2, (payload) => ({ ...payload, source: 'legacy' }));

    const result = service.upcast(eventType, 1, { amount: 100 });

    expect(result.schemaVersion).toBe(3);
    expect(result.payload).toEqual({ amount: 100, currency: 'TRY', source: 'legacy' });
  });

  it('stops upcasting at the highest registered step when a gap exists, without throwing', () => {
    const eventType = '__TestEventGap__';
    CURRENT_EVENT_SCHEMA_VERSIONS[eventType] = 5;

    const service = new EventUpcasterService();
    service.register(eventType, 1, (payload) => ({ ...payload, touched: true }));
    // No step registered for version 2 onward — upcast should stop at version 2.

    const result = service.upcast(eventType, 1, { original: true });

    expect(result.schemaVersion).toBe(2);
    expect(result.payload).toEqual({ original: true, touched: true });
  });

  it('defaults unknown event types to schema version 1', () => {
    expect(currentSchemaVersion('__NeverRegistered__')).toBe(1);
  });
});
