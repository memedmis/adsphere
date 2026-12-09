import { ConfigService } from '@nestjs/config';
import { EncryptionService, assertUsableEncryptionKey } from './encryption.service';

const GOOD_KEY = 'f3a1c9e07b5d42a8916e0c3b7d2f4a59e8b1c6d0a7f3e2b9c4d5a6e1f0b7c8d9';
const PUBLISHED_SAMPLE = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function serviceWithKey(key: string | undefined): EncryptionService {
  const config = { get: () => key } as unknown as ConfigService;
  return new EncryptionService(config);
}

describe('assertUsableEncryptionKey', () => {
  it('rejects a missing key', () => {
    expect(() => assertUsableEncryptionKey(undefined)).toThrow(/at least 32 characters/);
  });

  it('rejects a short key', () => {
    expect(() => assertUsableEncryptionKey('too-short')).toThrow(/at least 32 characters/);
  });

  it('rejects the published sample key in any letter case', () => {
    expect(() => assertUsableEncryptionKey(PUBLISHED_SAMPLE.toUpperCase())).toThrow(/published sample/);
  });

  it('accepts a generated key', () => {
    expect(assertUsableEncryptionKey(GOOD_KEY)).toBe(GOOD_KEY);
  });
});

describe('EncryptionService', () => {
  it('refuses to start with the published sample key', () => {
    expect(() => serviceWithKey(PUBLISHED_SAMPLE).onModuleInit()).toThrow(/published sample/);
  });

  it('round-trips a value with a valid key', () => {
    const service = serviceWithKey(GOOD_KEY);
    service.onModuleInit();
    const encrypted = service.encrypt('refresh-token-value');
    expect(encrypted).not.toContain('refresh-token-value');
    expect(service.decrypt(encrypted)).toBe('refresh-token-value');
  });
});
