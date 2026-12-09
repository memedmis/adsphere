import { MatchSignalKind } from '@prisma/client';

export interface MatchRuleDefinition {
  kind: MatchSignalKind;
  label: string;
  weight: number;
  /** Tek başına otomatik eşleşmeye yetmez */
  singletonBlocked?: boolean;
}

/** Genişletilebilir kural seti — yeni kaynaklar buraya provider eklenerek bağlanır. */
export const DEFAULT_MATCH_RULES: MatchRuleDefinition[] = [
  { kind: MatchSignalKind.PHONE, label: 'Telefon', weight: 100, singletonBlocked: true },
  { kind: MatchSignalKind.EMAIL, label: 'E-posta', weight: 90, singletonBlocked: true },
  { kind: MatchSignalKind.GCLID, label: 'Google gclid', weight: 100 },
  { kind: MatchSignalKind.GBRAID, label: 'Google gbraid', weight: 100 },
  { kind: MatchSignalKind.WBRAID, label: 'Google wbraid', weight: 100 },
  { kind: MatchSignalKind.FBCLID, label: 'Meta fbclid', weight: 100 },
  { kind: MatchSignalKind.MSCLKID, label: 'Microsoft msclkid', weight: 95 },
  { kind: MatchSignalKind.YCLID, label: 'Yandex yclid', weight: 95 },
  { kind: MatchSignalKind.VISITOR_ID, label: 'Visitor ID', weight: 90 },
  { kind: MatchSignalKind.GA4_CLIENT_ID, label: 'GA4 Client ID', weight: 90 },
  { kind: MatchSignalKind.SESSION_ID, label: 'Session ID', weight: 80 },
  { kind: MatchSignalKind.CRM_ID, label: 'CRM ID', weight: 90 },
  { kind: MatchSignalKind.CUSTOMER_ID, label: 'Müşteri ID', weight: 95 },
  { kind: MatchSignalKind.LANDING_PAGE, label: 'Landing Page', weight: 30 },
  { kind: MatchSignalKind.UTM_CAMPAIGN, label: 'UTM Kampanya', weight: 30 },
  { kind: MatchSignalKind.UTM_SOURCE, label: 'UTM Kaynak', weight: 15 },
  { kind: MatchSignalKind.UTM_MEDIUM, label: 'UTM Ortam', weight: 15 },
  { kind: MatchSignalKind.UTM_CONTENT, label: 'UTM İçerik', weight: 10 },
  { kind: MatchSignalKind.UTM_TERM, label: 'UTM Terim', weight: 10 },
  { kind: MatchSignalKind.FINGERPRINT, label: 'Fingerprint', weight: 50 },
  { kind: MatchSignalKind.IP_ADDRESS, label: 'IP Adresi', weight: 10 },
  { kind: MatchSignalKind.COUNTRY, label: 'Ülke', weight: 5 },
  { kind: MatchSignalKind.LANGUAGE, label: 'Dil', weight: 5 },
  { kind: MatchSignalKind.NAME_SIMILARITY, label: 'İsim Benzerliği', weight: 20, singletonBlocked: true },
  { kind: MatchSignalKind.MESSAGE_TIMING, label: 'Mesaj Zamanlaması', weight: 25 },
];

export const MATCH_THRESHOLDS = {
  /** 0-39: eşleştirme yapma */
  MIN_SCORE: 40,
  /** 60-79: olası eşleşme — otomatik bağla */
  AUTO_MATCH: 60,
  /** 80-94: çok yüksek */
  VERY_HIGH: 80,
  /** 95-100: kesin */
  CERTAIN: 95,
  /** WhatsApp mesaj ↔ tıklama penceresi (ms) */
  WHATSAPP_TIMING_WINDOW_MS: 15 * 60 * 1000,
} as const;

export function getRuleWeight(kind: MatchSignalKind): number {
  return DEFAULT_MATCH_RULES.find((r) => r.kind === kind)?.weight ?? 0;
}

export function getRuleLabel(kind: MatchSignalKind): string {
  return DEFAULT_MATCH_RULES.find((r) => r.kind === kind)?.label ?? kind;
}
