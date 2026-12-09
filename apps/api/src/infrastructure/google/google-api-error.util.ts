import { BadRequestException } from '@nestjs/common';

function extractMessage(error: unknown): string {
  if (typeof error === 'string') return error;

  if (error instanceof Error) {
    const enriched = error as Error & { errors?: unknown[] };
    if (enriched.errors?.length) {
      try {
        return JSON.stringify({ errors: enriched.errors });
      } catch {
        /* fall through */
      }
    }
    if (error.message) return error.message;
  }

  if (typeof error === 'object' && error !== null) {
    const record = error as { errors?: unknown[]; message?: string };
    if (record.errors?.length) {
      try {
        return JSON.stringify({ errors: record.errors });
      } catch {
        /* fall through */
      }
    }
    if (record.message) return String(record.message);
  }

  try {
    return JSON.stringify(error);
  } catch {
    return 'Bilinmeyen Google API hatası';
  }
}

export function throwGoogleApiBadRequest(error: unknown, context: string): never {
  const raw = extractMessage(error);

  if (raw.includes('insufficient authentication scopes') || raw.includes('Insufficient Permission')) {
    throw new BadRequestException(
      `${context}: Google izinleri eksik. Entegrasyonlar sayfasından "Yeniden Bağla" tıklayın ve tüm izinleri onaylayın (Ads + Analytics + Search Console).`,
    );
  }

  if (
    raw.includes('UNSUPPORTED_VERSION') ||
    raw.includes('Version v20 is deprecated') ||
    raw.includes('Version v21 is deprecated')
  ) {
    throw new BadRequestException(
      `${context}: Google Ads API sürümü güncel değil. API sunucusunu yeniden başlatın (pnpm dev). Paket google-ads-api v24 kullanılmalı.`,
    );
  }

  if (raw.includes('googleads.googleapis.com') || raw.includes('Google Ads API has not been used')) {
    throw new BadRequestException(
      `${context}: Google Ads API Cloud projenizde etkin değil. ` +
        'https://console.cloud.google.com/apis/library/googleads.googleapis.com adresinden etkinleştirin, ' +
        'birkaç dakika bekleyin ve sayfayı yenileyin.',
    );
  }

  if (raw.includes('analyticsadmin.googleapis.com') || raw.includes('Analytics Admin API')) {
    throw new BadRequestException(
      `${context}: Google Analytics Admin API etkin değil. ` +
        'https://console.cloud.google.com/apis/library/analyticsadmin.googleapis.com adresinden etkinleştirin.',
    );
  }

  if (raw.includes('analyticsdata.googleapis.com') || raw.includes('Analytics Data API')) {
    throw new BadRequestException(
      `${context}: Google Analytics Data API etkin değil. ` +
        'https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com adresinden etkinleştirin.',
    );
  }

  if (raw.includes('searchconsole.googleapis.com') || raw.includes('Search Console API')) {
    throw new BadRequestException(
      `${context}: Search Console API etkin değil. ` +
        'https://console.cloud.google.com/apis/library/searchconsole.googleapis.com adresinden etkinleştirin.',
    );
  }

  if (raw.includes('invalid_grant') || raw.includes('Token has been expired or revoked')) {
    throw new BadRequestException(
      `${context}: Google oturumu geçersiz. "Yeniden Bağla" ile Google hesabını tekrar bağlayın.`,
    );
  }

  if (
    raw.includes('only approved for use with test accounts') ||
    raw.includes('DEVELOPER_TOKEN_PROHIBITED') ||
    raw.includes('"authorization_error":10')
  ) {
    throw new BadRequestException(
      `${context}: Developer token yalnızca test hesapları için onaylı. ` +
        'Gerçek reklam hesapları için Google Ads API Center → Basic veya Standard erişim başvurusu yapın: ' +
        'https://ads.google.com/aw/apicenter',
    );
  }

  if (
    raw.includes('not yet enabled or has been deactivated') ||
    raw.includes('CUSTOMER_NOT_ENABLED') ||
    raw.includes('"authorization_error":24')
  ) {
    throw new BadRequestException(
      `${context}: Bu Google Ads hesabı devre dışı veya henüz etkin değil. ` +
        'Google Ads panelinden hesabın durumunu kontrol edin veya başka bir hesap seçin.',
    );
  }

  if (raw.includes('USER_PERMISSION_DENIED') || raw.includes('"authorization_error":2')) {
    throw new BadRequestException(
      `${context}: Bu Google Ads hesabına erişim izniniz yok. Hesap sahibinden erişim isteyin veya MCC yöneticisi olarak bağlanın.`,
    );
  }

  throw new BadRequestException(`${context}: ${raw}`);
}
