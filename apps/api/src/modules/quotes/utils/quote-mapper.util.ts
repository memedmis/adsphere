export interface ExternalQuoteRecord {
  externalQuoteId: string;
  externalContactId?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  offering?: string;
  lineItem?: string;
  doctor?: string;
  coordinator?: string;
  amount?: number;
  currency?: string;
  discount?: number;
  status?: string;
  cancelReason?: string;
  quotedAt?: string | Date;
  sourceUpdatedAt?: string | Date;
  lineItems?: Array<{ name: string; amount?: number; quantity?: number }>;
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

export function mapExternalQuote(raw: Record<string, unknown>): ExternalQuoteRecord {
  const externalQuoteId =
    pickString(raw, [
      'offer_number',
      'offerNumber',
      'externalQuoteId',
      'id',
      'quoteId',
      'quote_id',
      'teklif_id',
    ]) ?? '';
  return {
    externalQuoteId,
    externalContactId: pickString(raw, ['contactId', 'contact_id', 'müşteri_id', 'externalContactId']),
    contactName: pickString(raw, ['contactName', 'contact_name', 'müşteri', 'name', 'fullName']),
    phone: pickString(raw, ['phone', 'telefon', 'gsm', 'mobile']),
    email: pickString(raw, ['email', 'e_posta', 'mail']),
    offering: pickString(raw, ['offering', 'hizmet', 'procedure']),
    lineItem: pickString(raw, ['lineItem', 'line_item', 'hizmet_kalemi', 'item']),
    doctor: pickString(raw, ['doctor', 'doktor', 'physician']),
    coordinator: pickString(raw, ['coordinator', 'koordinator', 'coordinatorName']),
    amount:
      pickNumber(raw, ['amount', 'tutar', 'total', 'quoteAmount', 'teklif_tutari']) ?? 0,
    currency: pickString(raw, ['currency', 'para_birimi']) ?? 'TRY',
    discount: pickNumber(raw, ['discount', 'indirim']) ?? 0,
    status: pickString(raw, ['status', 'durum', 'state']),
    cancelReason: pickString(raw, ['cancelReason', 'cancel_reason', 'iptal_sebebi', 'rejectReason']),
    quotedAt: pickString(raw, ['quotedAt', 'createdAt', 'created_at', 'olusturulma_tarihi']),
    sourceUpdatedAt: pickString(raw, ['updatedAt', 'updated_at', 'guncellenme_tarihi']),
    raw,
  };
}

export function parseQuoteStatus(raw?: string): 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' {
  const value = (raw ?? '').toLowerCase();
  if (['approved', 'onaylandi', 'onaylandı', 'accepted', 'won', 'kabul'].some((s) => value.includes(s))) {
    return 'APPROVED';
  }
  if (['rejected', 'reddedildi', 'red', 'lost'].some((s) => value.includes(s))) {
    return 'REJECTED';
  }
  if (['cancelled', 'canceled', 'iptal'].some((s) => value.includes(s))) {
    return 'CANCELLED';
  }
  // draft, sent, viewed → bekleyen teklif
  return 'PENDING';
}

export function parseCsvQuotes(csv: string): ExternalQuoteRecord[] {
  const lines = csv.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(delimiter).map((h) => h.trim().replace(/^"|"$/g, ''));
  const records: ExternalQuoteRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    const row: Record<string, unknown> = {};
    headers.forEach((header, idx) => {
      row[header] = cols[idx] ?? '';
    });
    const mapped = mapExternalQuote(row);
    if (mapped.externalQuoteId) records.push(mapped);
  }

  return records;
}
