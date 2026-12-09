const MIN_JWT_SECRET_LENGTH = 32;
const PLACEHOLDER_PREFIXES = ['change-me', 'your-', 'changeme'];

/**
 * Returns the JWT signing secret, or throws a clear startup error when it is
 * missing, too short or still an example placeholder. A guessable secret lets
 * anyone forge access tokens, so the API refuses to start with one.
 */
export function assertUsableJwtSecret(secret: string | undefined): string {
  const value = secret?.trim() ?? '';
  if (value.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_ACCESS_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters. Generate one with: openssl rand -hex 32`,
    );
  }
  if (PLACEHOLDER_PREFIXES.some((prefix) => value.toLowerCase().startsWith(prefix))) {
    throw new Error('JWT_ACCESS_SECRET is still an example placeholder. Generate your own with: openssl rand -hex 32');
  }
  return value;
}
