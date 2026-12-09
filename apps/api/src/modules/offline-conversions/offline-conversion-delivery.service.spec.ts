import { OfflineConversionStatus } from '@prisma/client';
import { OfflineConversionDeliveryService } from './offline-conversion-delivery.service';
import type { OfflineConversionProvider } from './providers/offline-conversion-provider.interface';

function baseConversion(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'conv-1',
    organizationId: 'org-1',
    conversionType: 'LEAD_QUALIFIED',
    conversionTime: new Date('2026-01-01T00:00:00.000Z'),
    conversionValue: 100,
    currency: 'TRY',
    gclid: 'gclid-1',
    enhancedData: null,
    status: OfflineConversionStatus.PENDING,
    attempts: 0,
    nextRetryAt: null,
    ...overrides,
  };
}

function mockMetrics() {
  return {
    incrementCounter: jest.fn(),
    observeHistogram: jest.fn(),
    setGauge: jest.fn(),
  } as never;
}

function mockPrisma(conversion: ReturnType<typeof baseConversion>) {
  return {
    offlineConversion: {
      findFirst: jest.fn().mockResolvedValue(conversion),
      update: jest.fn().mockImplementation(({ data }) => {
        Object.assign(conversion, data);
        return Promise.resolve(conversion);
      }),
    },
    offlineConversionDelivery: {
      create: jest.fn().mockResolvedValue({ id: 'delivery-1' }),
    },
  } as never;
}

describe('OfflineConversionDeliveryService', () => {
  it('is idempotent: a terminal (UPLOADED) conversion is not re-delivered and the provider is never called', async () => {
    const conversion = baseConversion({ status: OfflineConversionStatus.UPLOADED, attempts: 1 });
    const prisma = mockPrisma(conversion);
    const provider: OfflineConversionProvider = { name: 'GOOGLE_ADS', upload: jest.fn() };
    const service = new OfflineConversionDeliveryService(prisma, mockMetrics(), provider);

    const result = await service.attemptDelivery('org-1', 'conv-1');

    expect(result?.status).toBe(OfflineConversionStatus.UPLOADED);
    expect(provider.upload).not.toHaveBeenCalled();
    expect((prisma as any).offlineConversionDelivery.create).not.toHaveBeenCalled();
  });

  it('is idempotent: a DEAD_LETTER conversion is not re-delivered (no accidental resurrection)', async () => {
    const conversion = baseConversion({ status: OfflineConversionStatus.DEAD_LETTER, attempts: 8 });
    const prisma = mockPrisma(conversion);
    const provider: OfflineConversionProvider = { name: 'GOOGLE_ADS', upload: jest.fn() };
    const service = new OfflineConversionDeliveryService(prisma, mockMetrics(), provider);

    const result = await service.attemptDelivery('org-1', 'conv-1');

    expect(result?.status).toBe(OfflineConversionStatus.DEAD_LETTER);
    expect(provider.upload).not.toHaveBeenCalled();
  });

  it('returns null for an unknown/foreign conversion id (no cross-tenant leakage, no throw)', async () => {
    const prisma = {
      offlineConversion: { findFirst: jest.fn().mockResolvedValue(null), update: jest.fn() },
      offlineConversionDelivery: { create: jest.fn() },
    } as never;
    const service = new OfflineConversionDeliveryService(prisma, mockMetrics());

    const result = await service.attemptDelivery('org-1', 'does-not-exist');
    expect(result).toBeNull();
  });

  it('on provider SUCCESS: transitions to UPLOADED and appends exactly one ledger row', async () => {
    const conversion = baseConversion();
    const prisma = mockPrisma(conversion);
    const provider: OfflineConversionProvider = {
      name: 'GOOGLE_ADS',
      upload: jest.fn().mockResolvedValue({
        status: 'SUCCESS',
        httpStatus: 200,
        providerConversionId: 'pcid-1',
        responsePayload: { ok: true },
      }),
    };
    const service = new OfflineConversionDeliveryService(prisma, mockMetrics(), provider);

    const result = await service.attemptDelivery('org-1', 'conv-1');

    expect(result?.status).toBe(OfflineConversionStatus.UPLOADED);
    expect(result?.attempt).toBe(1);
    expect((prisma as any).offlineConversionDelivery.create).toHaveBeenCalledTimes(1);
    expect((prisma as any).offlineConversionDelivery.create.mock.calls[0][0].data.status).toBe('SUCCESS');
    expect(conversion.status).toBe(OfflineConversionStatus.UPLOADED);
    expect(conversion.nextRetryAt).toBeNull();
  });

  it('on provider FAILURE below max attempts: transitions to RETRYING with a computed nextRetryAt, and appends a ledger row', async () => {
    const conversion = baseConversion({ attempts: 2 }); // this attempt becomes #3
    const prisma = mockPrisma(conversion);
    const provider: OfflineConversionProvider = {
      name: 'GOOGLE_ADS',
      upload: jest.fn().mockResolvedValue({
        status: 'FAILURE',
        httpStatus: 500,
        responsePayload: { error: 'upstream 500' },
        errorMessage: 'upstream 500',
      }),
    };
    const service = new OfflineConversionDeliveryService(prisma, mockMetrics(), provider);

    const result = await service.attemptDelivery('org-1', 'conv-1');

    expect(result?.status).toBe(OfflineConversionStatus.RETRYING);
    expect(result?.attempt).toBe(3);
    expect(conversion.nextRetryAt).toBeInstanceOf(Date);
    expect((prisma as any).offlineConversionDelivery.create).toHaveBeenCalledTimes(1);
  });

  it('on the 8th failed attempt: moves to DEAD_LETTER (DLQ), clears nextRetryAt, and increments the DLQ metric', async () => {
    const conversion = baseConversion({ attempts: 7 }); // this attempt becomes #8 == MAX_DELIVERY_ATTEMPTS
    const prisma = mockPrisma(conversion);
    const provider: OfflineConversionProvider = {
      name: 'GOOGLE_ADS',
      upload: jest.fn().mockResolvedValue({
        status: 'FAILURE',
        httpStatus: 500,
        responsePayload: { error: 'still failing' },
        errorMessage: 'still failing',
      }),
    };
    const metrics = mockMetrics();
    const service = new OfflineConversionDeliveryService(prisma, metrics, provider);

    const result = await service.attemptDelivery('org-1', 'conv-1');

    expect(result?.status).toBe(OfflineConversionStatus.DEAD_LETTER);
    expect(result?.attempt).toBe(8);
    expect(conversion.nextRetryAt).toBeNull();
    expect((metrics as any).incrementCounter).toHaveBeenCalledWith('offline_conversion_dlq_total');
  });

  it('when the provider throws (network error), still records an append-only ledger row and moves to RETRYING/DEAD_LETTER instead of crashing the worker', async () => {
    const conversion = baseConversion({ attempts: 0 });
    const prisma = mockPrisma(conversion);
    const provider: OfflineConversionProvider = {
      name: 'GOOGLE_ADS',
      upload: jest.fn().mockRejectedValue(new Error('ECONNRESET')),
    };
    const service = new OfflineConversionDeliveryService(prisma, mockMetrics(), provider);

    const result = await service.attemptDelivery('org-1', 'conv-1');

    expect(result?.status).toBe(OfflineConversionStatus.RETRYING);
    expect((prisma as any).offlineConversionDelivery.create).toHaveBeenCalledTimes(1);
    expect((prisma as any).offlineConversionDelivery.create.mock.calls[0][0].data.status).toBe('ERROR');
  });

  it('opens the circuit after repeated provider failures and short-circuits subsequent attempts without calling the provider again', async () => {
    const provider: OfflineConversionProvider = {
      name: 'GOOGLE_ADS',
      upload: jest.fn().mockRejectedValue(new Error('boom')),
    };
    const service = new OfflineConversionDeliveryService({} as never, mockMetrics(), provider);

    // Drive 5 failures (default failureThreshold) across independent conversions to open the shared circuit breaker.
    for (let i = 0; i < 5; i++) {
      const conversion = baseConversion({ id: `conv-${i}`, attempts: 0 });
      const prisma = mockPrisma(conversion);
      (service as unknown as { prisma: unknown }).prisma = prisma;
      await service.attemptDelivery('org-1', `conv-${i}`);
    }

    const conversion = baseConversion({ id: 'conv-after-open', attempts: 0 });
    const prisma = mockPrisma(conversion);
    (service as unknown as { prisma: unknown }).prisma = prisma;
    const uploadCallsBefore = (provider.upload as jest.Mock).mock.calls.length;

    const result = await service.attemptDelivery('org-1', 'conv-after-open');

    // Circuit is OPEN: provider.upload must not be invoked again, yet the ledger still records the rejection.
    expect((provider.upload as jest.Mock).mock.calls.length).toBe(uploadCallsBefore);
    expect(result?.status).toBe(OfflineConversionStatus.RETRYING);
    expect((prisma as any).offlineConversionDelivery.create.mock.calls[0][0].data.status).toBe('CIRCUIT_OPEN');
  });
});
