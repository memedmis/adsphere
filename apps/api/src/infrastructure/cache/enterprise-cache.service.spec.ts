import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';

describe('EnterpriseCacheService', () => {
  it('returns configured TTL in seconds', () => {
    const service = new EnterpriseCacheService(
      { get: jest.fn(), set: jest.fn(), del: jest.fn() } as never,
      { get: (key: string) => (key === 'CACHE_TTL_SECONDS' ? '600' : undefined) } as never,
    );
    expect(service.getTtlSeconds()).toBe(600);
  });
});
