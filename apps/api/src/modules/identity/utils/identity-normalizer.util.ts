export function normalizePhone(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  let digits = raw.replace(/\D/g, '');
  if (!digits) return undefined;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `90${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith('5')) {
    digits = `90${digits}`;
  }
  return digits.length >= 10 ? digits : undefined;
}

export function normalizeEmail(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const email = raw.trim().toLowerCase();
  return email.includes('@') ? email : undefined;
}

export function normalizeClickId(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  return value.length > 0 ? value : undefined;
}

export function normalizeSessionId(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  return value.length >= 4 ? value : undefined;
}

export function normalizeFingerprint(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim().toLowerCase();
  return value.length >= 8 ? value : undefined;
}

export function normalizeCrmId(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  return value.length > 0 ? value : undefined;
}

export function normalizeIpAddress(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  return value.includes('.') || value.includes(':') ? value : undefined;
}

export function scopedIdentityValue(scope: string, value: string): string {
  return value.includes(':') ? value : `${scope}:${value}`;
}
