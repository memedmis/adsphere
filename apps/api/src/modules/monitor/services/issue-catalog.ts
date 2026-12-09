export interface SmartIssue {
  issueCode: string;
  title: string;
  userMessage: string;
  probableCause: string;
  suggestion: string;
  severity: 'WARNING' | 'CRITICAL';
  scorePenalty: number;
}

export const ISSUE_CATALOG: Record<string, Omit<SmartIssue, 'issueCode'>> = {
  PAGE_DOWN: {
    title: 'Sayfa Açılmıyor',
    userMessage: 'Landing page\'inize erişilemiyor. Reklam trafiği boşa gidiyor olabilir.',
    probableCause: 'Sunucu kapalı, DNS hatası veya domain süresi dolmuş olabilir.',
    suggestion: 'Web sitenizin çalıştığını tarayıcıdan kontrol edin. Hosting sağlayıcınızla iletişime geçin.',
    severity: 'CRITICAL',
    scorePenalty: 25,
  },
  SSL_INVALID: {
    title: 'SSL Sertifikası Sorunu',
    userMessage: 'Siteniz güvenli bağlantı (HTTPS) kullanmıyor veya sertifika geçersiz.',
    probableCause: 'SSL sertifikası süresi dolmuş veya yanlış yapılandırılmış.',
    suggestion: 'Hosting panelinizden SSL sertifikasını yenileyin veya Let\'s Encrypt ile aktif edin.',
    severity: 'CRITICAL',
    scorePenalty: 15,
  },
  HTTP_404: {
    title: 'Sayfa Bulunamadı (404)',
    userMessage: 'Reklamınızdaki landing page adresi artık mevcut değil.',
    probableCause: 'Sayfa silinmiş, URL değiştirilmiş veya yanlış yönlendirme yapılmış.',
    suggestion: 'Google Ads\'deki Final URL\'yi kontrol edin ve doğru sayfaya yönlendirin.',
    severity: 'CRITICAL',
    scorePenalty: 20,
  },
  HTTP_500: {
    title: 'Sunucu Hatası (500)',
    userMessage: 'Sayfanız sunucu hatası veriyor, ziyaretçiler siteye ulaşamıyor.',
    probableCause: 'Web sunucusunda veya uygulama kodunda kritik hata.',
    suggestion: 'Web geliştiricinizden sunucu loglarını kontrol etmesini isteyin.',
    severity: 'CRITICAL',
    scorePenalty: 20,
  },
  REDIRECT_ERROR: {
    title: 'Yönlendirme Hatası',
    userMessage: 'Sayfa açılırken yönlendirme zincirinde sorun oluştu.',
    probableCause: 'Sonsuz yönlendirme döngüsü veya bozuk redirect kuralı.',
    suggestion: 'URL yönlendirme kurallarınızı (.htaccess, nginx config) kontrol edin.',
    severity: 'WARNING',
    scorePenalty: 10,
  },
  ROBOTS_BLOCKED: {
    title: 'Robots.txt Engeli',
    userMessage: 'Sayfanız robots.txt tarafından engellenmiş olabilir.',
    probableCause: 'robots.txt dosyasında sayfa veya dizin disallow edilmiş.',
    suggestion: 'robots.txt dosyanızı kontrol edin, landing page engellenmemeli.',
    severity: 'WARNING',
    scorePenalty: 5,
  },
  ROBOTS_FULL_SITE_BLOCKED: {
    title: 'Ana Site robots.txt Engeli',
    userMessage: 'Ana site robots.txt dosyasında tüm siteyi kapatan Disallow: / kuralı var. Google Ads ve SEO için kritik sorun.',
    probableCause: 'WordPress/Yoast robots.txt ayarında tüm site engellenmiş.',
    suggestion: 'www robots.txt dosyasından "Disallow: /" satırını kaldırın. /wp-admin/ gibi kısmi engeller normaldir.',
    severity: 'CRITICAL',
    scorePenalty: 15,
  },
  ROBOTS_ADS_FULL_SITE_BLOCKED: {
    title: 'ads.* robots.txt Tüm Siteyi Engelliyor',
    userMessage: 'ads alt alanı robots.txt ile tamamen taranmaya kapalı (Disallow: /). Reklam landing sayfaları indekslenemez.',
    probableCause: 'ads alt alanında Yoast/WordPress robots.txt ayarı tüm siteyi engelliyor.',
    suggestion: 'ads.<alan-adiniz>/robots.txt dosyasından "Disallow: /" satırını kaldırın. Yoast SEO > Site Tarama ayarlarını kontrol edin.',
    severity: 'CRITICAL',
    scorePenalty: 15,
  },
  ROBOTS_ADV_FULL_SITE_BLOCKED: {
    title: 'adv.* robots.txt Tüm Siteyi Engelliyor',
    userMessage: 'adv alt alanı robots.txt ile tamamen taranmaya kapalı (Disallow: /). Reklam landing sayfaları indekslenemez.',
    probableCause: 'adv alt alanında Yoast/WordPress robots.txt ayarı tüm siteyi engelliyor.',
    suggestion: 'adv.<alan-adiniz>/robots.txt dosyasından "Disallow: /" satırını kaldırın. Yoast SEO > Site Tarama ayarlarını kontrol edin.',
    severity: 'CRITICAL',
    scorePenalty: 15,
  },
  ROBOTS_SUBDOMAIN_FULL_SITE_BLOCKED: {
    title: 'Reklam Alt Alanı robots.txt Engeli',
    userMessage: 'Reklam alt alanı robots.txt ile tamamen taranmaya kapalı (Disallow: /).',
    probableCause: 'Landing alt alanında robots.txt tüm siteyi engelliyor.',
    suggestion: 'İlgili alt alanın robots.txt dosyasından "Disallow: /" satırını kaldırın.',
    severity: 'CRITICAL',
    scorePenalty: 15,
  },
  GTM_MISSING: {
    title: 'Tag Manager Bulunamadı',
    userMessage: 'Google Tag Manager sitede bulunamadı. Google Ads dönüşümleri kaydedilmiyor olabilir.',
    probableCause: 'GTM kodu siteden kaldırılmış, yanlış sayfaya eklenmiş veya publish edilmemiş.',
    suggestion: 'Google Tag Manager panelinizden container\'ı kontrol edin ve kodu tüm sayfalara ekleyin.',
    severity: 'CRITICAL',
    scorePenalty: 20,
  },
  GA4_MISSING: {
    title: 'Analytics Etiketi Yok',
    userMessage: 'Google Analytics 4 etiketi sayfada tespit edilemedi.',
    probableCause: 'GA4 etiketi GTM\'den kaldırılmış veya hiç eklenmemiş.',
    suggestion: 'GA4 measurement ID\'nizi GTM veya site koduna ekleyin.',
    severity: 'WARNING',
    scorePenalty: 10,
  },
  ADS_CONVERSION_MISSING: {
    title: 'Dönüşüm Etiketi Yok',
    userMessage: 'Google Ads dönüşüm etiketi bulunamadı. Reklam dönüşümleriniz ölçülmüyor olabilir.',
    probableCause: 'Conversion tag GTM\'de silinmiş veya tetikleyici yanlış yapılandırılmış.',
    suggestion: 'Google Ads > Hedefler > Dönüşümler bölümünden etiket kurulumunu doğrulayın.',
    severity: 'CRITICAL',
    scorePenalty: 20,
  },
  CONSENT_MODE_OFF: {
    title: 'Consent Mode Pasif',
    userMessage: 'Consent Mode tespit edilemedi. GDPR/KVKK uyumu ve ölçüm doğruluğu etkilenebilir.',
    probableCause: 'Cookie banner veya consent API entegrasyonu eksik.',
    suggestion: 'GTM\'de Consent Mode v2 ayarlarını yapılandırın ve cookie banner ile entegre edin.',
    severity: 'WARNING',
    scorePenalty: 10,
  },
  ENHANCED_CONVERSION_MISSING: {
    title: 'Enhanced Conversion Pasif',
    userMessage: 'Enhanced Conversions tespit edilemedi.',
    probableCause: 'Enhanced conversion tag GTM\'de yapılandırılmamış.',
    suggestion: 'Google Ads\'de Enhanced Conversions\'ı aktif edin ve GTM tag\'ini ekleyin.',
    severity: 'WARNING',
    scorePenalty: 8,
  },
  SLOW_PAGE: {
    title: 'Yavaş Sayfa',
    userMessage: 'Sayfa yükleme süresi eşiğin üzerinde.',
    probableCause: 'Büyük görseller, yavaş sunucu veya ağır scriptler.',
    suggestion: 'Sayfa hızını optimize edin, görselleri sıkıştırın ve gereksiz scriptleri kaldırın.',
    severity: 'WARNING',
    scorePenalty: 5,
  },
  PAGESPEED_LOW: {
    title: 'Düşük PageSpeed Skoru',
    userMessage: 'Google PageSpeed Insights (Lighthouse) performans skoru düşük.',
    probableCause: 'Ağır görseller, render-blocking JavaScript veya yavaş sunucu yanıtı.',
    suggestion: 'pagespeed.web.dev raporunu açın; LCP, CLS ve TBT önerilerini uygulayın.',
    severity: 'WARNING',
    scorePenalty: 8,
  },
  CONVERSION_REQUEST_FAILED: {
    title: 'Dönüşüm İsteği Gözlemlenemedi',
    userMessage: 'Tarayıcı testinde Google Ads dönüşüm isteği tespit edilemedi.',
    probableCause: 'Conversion tag tetiklenmiyor veya consent engelliyor olabilir.',
    suggestion: 'GTM preview modunda conversion tag\'ini test edin.',
    severity: 'CRITICAL',
    scorePenalty: 15,
  },
  JS_ERROR: {
    title: 'JavaScript Hatası',
    userMessage: 'Sayfada JavaScript hatası tespit edildi.',
    probableCause: 'Bozuk script veya üçüncü parti entegrasyon hatası.',
    suggestion: 'Tarayıcı konsol loglarını kontrol edin.',
    severity: 'WARNING',
    scorePenalty: 8,
  },
  CWV_POOR: {
    title: 'Core Web Vitals Düşük',
    userMessage: 'Sayfa düzen kayması (CLS) eşiğin üzerinde.',
    probableCause: 'Geç yüklenen görseller veya dinamik içerik.',
    suggestion: 'Görsellere boyut attribute\'u ekleyin, lazy load optimize edin.',
    severity: 'WARNING',
    scorePenalty: 5,
  },
  WHATSAPP_MISSING: {
    title: 'WhatsApp Linki Yok',
    userMessage: 'Sayfada WhatsApp iletişim linki bulunamadı.',
    probableCause: 'CTA kaldırılmış veya farklı formatta.',
    suggestion: 'Reklam landing page\'ine WhatsApp butonu ekleyin.',
    severity: 'WARNING',
    scorePenalty: 3,
  },
  PHONE_MISSING: {
    title: 'Telefon Linki Yok',
    userMessage: 'Sayfada tıklanabilir telefon linki bulunamadı.',
    probableCause: 'tel: linki yok veya sadece metin olarak yazılmış.',
    suggestion: 'Telefon numarasını tel: linki olarak ekleyin.',
    severity: 'WARNING',
    scorePenalty: 3,
  },
};

export function getSmartIssue(issueCode: string): SmartIssue {
  const entry = ISSUE_CATALOG[issueCode];
  if (entry) {
    return { issueCode, ...entry };
  }
  return {
    issueCode,
    title: 'Bilinmeyen Sorun',
    userMessage: 'Bir altyapı sorunu tespit edildi.',
    probableCause: 'Detaylı analiz gerekli.',
    suggestion: 'Teknik ekibinizle kontrol edin.',
    severity: 'WARNING',
    scorePenalty: 5,
  };
}

const ISSUE_PRIORITY: Record<string, number> = {
  PAGE_DOWN: 100,
  HTTP_404: 95,
  HTTP_500: 90,
  SSL_INVALID: 85,
  ROBOTS_FULL_SITE_BLOCKED: 80,
  ROBOTS_ADS_FULL_SITE_BLOCKED: 79,
  ROBOTS_ADV_FULL_SITE_BLOCKED: 78,
  ROBOTS_SUBDOMAIN_FULL_SITE_BLOCKED: 77,
  GTM_MISSING: 75,
  ADS_CONVERSION_MISSING: 70,
  CONVERSION_REQUEST_FAILED: 65,
  ROBOTS_BLOCKED: 40,
  REDIRECT_ERROR: 35,
  GA4_MISSING: 30,
  CONSENT_MODE_OFF: 25,
  ENHANCED_CONVERSION_MISSING: 20,
  SLOW_PAGE: 15,
  PAGESPEED_LOW: 14,
  JS_ERROR: 12,
  CWV_POOR: 10,
  WHATSAPP_MISSING: 5,
  PHONE_MISSING: 5,
};

export function pickPrimaryIssue(issueCodes: string[]): string | null {
  const unique = [...new Set(issueCodes)];
  if (unique.length === 0) return null;
  return unique.sort((a, b) => (ISSUE_PRIORITY[b] ?? 0) - (ISSUE_PRIORITY[a] ?? 0))[0];
}

export function formatCheckUserMessage(issueCode: string | null, hostname?: string): string {
  if (!issueCode) return 'Tüm kontroller başarılı.';
  const issue = getSmartIssue(issueCode);
  const hostLabel = hostname ? `${hostname}: ` : '';
  return `${hostLabel}${issue.userMessage}`;
}
