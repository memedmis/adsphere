export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/td>/gi, ': ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\r/g, '')
    .trim();
}

const FIELD_ALIASES: Record<string, string[]> = {
  displayName: ['tam adı', 'tam adi', 'ad soyad', 'name', 'full name', 'isim'],
  phone: ['telefon', 'phone', 'tel', 'gsm', 'mobile'],
  email: ['e-posta', 'e posta', 'email', 'mail', 'eposta'],
  pageUrl: ['page url', 'landing page', 'sayfa url', 'url', 'page'],
  date: ['date', 'tarih'],
  time: ['time', 'saat'],
  userAgent: ['user agent', 'user-agent'],
  ip: ['ip', 'ip address', 'ip adresi'],
  utmSource: ['utm_source', 'utm source'],
  utmMedium: ['utm_medium', 'utm medium'],
  utmCampaign: ['utm_campaign', 'utm campaign'],
  utmContent: ['utm_content', 'utm content'],
  utmTerm: ['utm_term', 'utm term'],
  gclid: ['gclid'],
  gbraid: ['gbraid'],
  wbraid: ['wbraid'],
  fbclid: ['fbclid'],
  yclid: ['yclid'],
  gadCampaignId: ['gad_campaignid', 'gad campaignid', 'gad_campaign_id'],
  gadSource: ['gad_source', 'gad source'],
  referer: ['referer', 'referrer'],
  language: ['language', 'dil'],
  site: ['site', 'website', 'web sitesi'],
  formType: ['form', 'form type', 'form tipi'],
};

function normalizeLabel(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, ' ').replace(/:$/, '');
}

export function extractLabelValueFields(text: string): Record<string, string> {
  const fields: Record<string, string> = {};
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const label = normalizeLabel(line.slice(0, colonIdx));
    const value = line.slice(colonIdx + 1).trim();
    if (!value) continue;
    fields[label] = value;
  }

  return fields;
}

export function pickField(fields: Record<string, string>, canonicalKey: keyof typeof FIELD_ALIASES): string | undefined {
  for (const [label, value] of Object.entries(fields)) {
    const normalized = normalizeLabel(label);
    const aliases = FIELD_ALIASES[canonicalKey] ?? [];
    if (aliases.some((alias) => normalized === alias || normalized.includes(alias))) {
      return value.trim() || undefined;
    }
  }
  return undefined;
}

export function parseFormDateTime(dateStr?: string, timeStr?: string): Date | undefined {
  if (!dateStr) return undefined;
  const combined = timeStr ? `${dateStr} ${timeStr}` : dateStr;
  const parsed = new Date(combined);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}
