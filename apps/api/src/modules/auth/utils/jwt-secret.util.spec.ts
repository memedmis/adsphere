import { assertUsableJwtSecret } from './jwt-secret.util';

describe('assertUsableJwtSecret', () => {
  it('rejects a missing secret', () => {
    expect(() => assertUsableJwtSecret(undefined)).toThrow(/at least 32 characters/);
  });

  it('rejects a short secret', () => {
    expect(() => assertUsableJwtSecret('short-secret')).toThrow(/at least 32 characters/);
  });

  it('rejects the example placeholder even though it is long enough', () => {
    expect(() => assertUsableJwtSecret('change-me-access-secret-min-32-chars')).toThrow(/placeholder/);
  });

  it('accepts a generated secret', () => {
    const secret = '9c2f7a4e1b8d6035f2e9a7c4b1d8e6f3a0c7b4e1d8f5a2c9e6b3d0f7a4c1e8b5';
    expect(assertUsableJwtSecret(secret)).toBe(secret);
  });
});
