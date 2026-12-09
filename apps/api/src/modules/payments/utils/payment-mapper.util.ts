export interface ExternalPaymentRecord {
  externalPaymentId: string;
  externalContactId?: string;
  externalQuoteId?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  offering?: string;
  doctor?: string;
  amount?: number;
  currency?: string;
  status?: string;
  paymentMethod?: string;
  paidAt?: string | Date;
  sourceUpdatedAt?: string | Date;
  raw?: Record<string, unknown>;
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number') return String(value);
  }
  return undefined;
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === 'number' && !Number.isNaN(value)) return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value.replace(',', '.'));
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  return undefined;
}

export function mapExternalPayment(raw: Record<string, unknown>): ExternalPaymentRecord {
  const externalPaymentId =
    pickString(raw, ['id', 'paymentId', 'payment_id', 'tahsilat_id', 'externalPaymentId']) ?? '';
  return {
    externalPaymentId,
    externalContactId: pickString(raw, ['contactId', 'contact_id', 'musteri_id', 'customerId', 'externalContactId']),
    externalQuoteId: pickString(raw, ['quoteId', 'quote_id', 'teklif_id', 'externalQuoteId']),
    contactName: pickString(raw, ['contactName', 'contact_name', 'customerName', 'musteri', 'name']),
    phone: pickString(raw, ['phone', 'telefon', 'gsm']),
    email: pickString(raw, ['email', 'mail']),
    offering: pickString(raw, ['offering', 'hizmet']),
    doctor: pickString(raw, ['doctor', 'doktor']),
    amount: pickNumber(raw, ['amount', 'tutar', 'paidAmount', 'tahsilat_tutari']) ?? 0,
    currency: pickString(raw, ['currency', 'para_birimi']) ?? 'TRY',
    status: pickString(raw, ['status', 'durum']),
    paymentMethod: pickString(raw, ['paymentMethod', 'odeme_yontemi', 'method']),
    paidAt: pickString(raw, ['paidAt', 'paymentDate', 'odeme_tarihi', 'createdAt']),
    sourceUpdatedAt: pickString(raw, ['updatedAt', 'updated_at']),
    raw,
  };
}

export function parsePaymentStatus(raw?: string): 'PENDING' | 'COMPLETED' | 'REFUNDED' | 'CANCELLED' {
  const value = (raw ?? '').toLowerCase();
  if (['refund', 'iade', 'refunded'].some((s) => value.includes(s))) return 'REFUNDED';
  if (['cancel', 'iptal', 'cancelled'].some((s) => value.includes(s))) return 'CANCELLED';
  if (['pending', 'bekliyor', 'beklemede'].some((s) => value.includes(s))) return 'PENDING';
  return 'COMPLETED';
}

export function parseCsvPayments(csv: string): ExternalPaymentRecord[] {
  const lines = csv.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(delimiter).map((h) => h.trim().replace(/^"|"$/g, ''));
  const records: ExternalPaymentRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    const row: Record<string, unknown> = {};
    headers.forEach((header, idx) => {
      row[header] = cols[idx] ?? '';
    });
    const mapped = mapExternalPayment(row);
    if (mapped.externalPaymentId) records.push(mapped);
  }

  return records;
}
