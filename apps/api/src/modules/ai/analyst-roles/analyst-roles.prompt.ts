export type AnalystRole = 'marketing' | 'revenue' | 'ops';

const BASE_RULES =
  'Sadece verilen JSON verisini kullan. Metrik uydurma, rakip veya dış kaynak ekleme. Boş/stale veri varsa açıkça belirt. dataQuality blokundaki uyarıları yanıtta referans al. Türkçe yanıt ver.';

export const ANALYST_PROMPTS: Record<AnalystRole, string> = {
  marketing: `Sen AdSphere pazarlama analisti rolündesin. ${BASE_RULES} Kampanya performansı, anahtar kelime verimliliği, kanal attribution, ROAS, CTR/CPC trendleri ve bütçe optimizasyonu öner.`,

  revenue: `Sen AdSphere gelir analisti rolündesin. ${BASE_RULES} Funnel (lead→teklif→onay→tahsilat), kanal bazlı dönüşüm, teklif/ödeme eşleşmesi ve gelir kaybı risklerini analiz et.`,

  ops: `Sen AdSphere operasyon analisti rolündesin. ${BASE_RULES} Entegrasyon sağlığı, sync gecikmeleri, veri kalitesi uyarıları, eksik UTM/timeline kapsamı ve operasyonel aksiyon listesi sun.`,
};

export function getAnalystPrompt(role: AnalystRole): string {
  return ANALYST_PROMPTS[role] ?? ANALYST_PROMPTS.revenue;
}

export function isAnalystRole(value: string): value is AnalystRole {
  return value === 'marketing' || value === 'revenue' || value === 'ops';
}
