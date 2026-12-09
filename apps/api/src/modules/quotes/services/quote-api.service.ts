import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mapExternalQuote, type ExternalQuoteRecord } from '../utils/quote-mapper.util';

/** How the quote API token is sent: `Authorization: Bearer <token>` or `X-Api-Key: <token>`. */
type QuoteApiAuthMode = 'Bearer' | 'X-Api-Key';

@Injectable()
export class QuoteApiService {
  private readonly logger = new Logger(QuoteApiService.name);

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    const baseUrl = this.configService.get<string>('QUOTE_API_BASE_URL');
    return Boolean(baseUrl && !baseUrl.startsWith('YOUR_'));
  }

  /** QUOTE_API_AUTH_HEADER=x-api-key switches to the X-Api-Key header; anything else uses Bearer. */
  private authMode(): QuoteApiAuthMode {
    const header = this.configService.get<string>('QUOTE_API_AUTH_HEADER')?.trim().toLowerCase();
    return header === 'x-api-key' ? 'X-Api-Key' : 'Bearer';
  }

  getSetupInfo() {
    const baseUrl = this.configService.get<string>('QUOTE_API_BASE_URL');
    const path = this.configService.get<string>('QUOTE_API_QUOTES_PATH') ?? '/integration/quotes';
    const token = this.configService.get<string>('QUOTE_API_TOKEN');

    return {
      configured: this.isConfigured(),
      provider: 'Quote API',
      baseUrl: baseUrl || undefined,
      quotesPath: path,
      hasToken: Boolean(token && !token.startsWith('YOUR_')),
      authMode: this.authMode(),
      setupHint:
        'AdSphere .env: QUOTE_API_BASE_URL + QUOTE_API_TOKEN + QUOTE_API_QUOTES_PATH (+ QUOTE_API_AUTH_HEADER=x-api-key if your API expects that header)',
    };
  }

  async fetchQuotes(): Promise<ExternalQuoteRecord[]> {
    const baseUrl = this.configService.get<string>('QUOTE_API_BASE_URL');
    const token = this.configService.get<string>('QUOTE_API_TOKEN');
    const path = this.configService.get<string>('QUOTE_API_QUOTES_PATH') ?? '/integration/quotes';
    const sinceDays = Number(this.configService.get<string>('QUOTE_API_SINCE_DAYS') ?? 90);

    if (!baseUrl || baseUrl.startsWith('YOUR_')) {
      throw new BadRequestException(
        'QUOTE_API_BASE_URL .env dosyasında ayarlanmamış. Teklif sisteminizin API adresini ekleyin (ör. http://localhost:5000).',
      );
    }

    const url = new URL(`${baseUrl.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`);
    if (sinceDays > 0) {
      const since = new Date();
      since.setDate(since.getDate() - sinceDays);
      url.searchParams.set('since', since.toISOString().slice(0, 10));
    }
    url.searchParams.set('limit', '1000');

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token && !token.startsWith('YOUR_')) {
      if (this.authMode() === 'X-Api-Key') {
        headers['X-Api-Key'] = token;
      } else {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    const response = await fetch(url.toString(), { headers });
    if (!response.ok) {
      const body = await response.text();
      this.logger.error(`Quote API ${response.status}: ${body.slice(0, 200)}`);
      throw new BadRequestException(
        `Teklif API hatası (${response.status}). URL, port ve API anahtarı doğru mu?`,
      );
    }

    const payload = await response.json();
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.quotes)
          ? payload.quotes
          : [];

    if (!Array.isArray(rows)) {
      throw new BadRequestException('Teklif API yanıtı beklenen formatta değil (dizi bekleniyor).');
    }

    return rows
      .filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null)
      .map((row) => mapExternalQuote(row))
      .filter((q) => q.externalQuoteId);
  }
}
