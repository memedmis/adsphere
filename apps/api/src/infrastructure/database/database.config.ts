export function isPostgresDatabase(): boolean {
  return (process.env.DATABASE_URL || '').startsWith('postgresql');
}

export function isSqliteDatabase(): boolean {
  const url = process.env.DATABASE_URL || '';
  return url.startsWith('file:') || url.endsWith('.db');
}

export function getDatabaseProviderLabel(): 'postgresql' | 'sqlite' | 'unknown' {
  if (isPostgresDatabase()) return 'postgresql';
  if (isSqliteDatabase()) return 'sqlite';
  return 'unknown';
}
