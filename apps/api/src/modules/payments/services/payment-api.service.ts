import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ExternalPaymentRecord, mapExternalPayment } from '../utils/payment-mapper.util';

@Injectable()
export class PaymentApiService {
  constructor(private readonly configService: ConfigService) {}

  getSetupInfo() {
    const baseUrl = this.configService.get<string>('PAYMENT_API_BASE_URL');
    const token = this.configService.get<string>('PAYMENT_API_TOKEN');
    const paymentsPath = this.configService.get<string>('PAYMENT_API_PAYMENTS_PATH', '/api/payments');
    return {
      configured: Boolean(baseUrl && token),
      baseUrl: baseUrl || undefined,
      paymentsPath,
      hasToken: Boolean(token),
    };
  }

  async fetchPayments(): Promise<ExternalPaymentRecord[]> {
    const baseUrl = this.configService.get<string>('PAYMENT_API_BASE_URL');
    const token = this.configService.get<string>('PAYMENT_API_TOKEN');
    const paymentsPath = this.configService.get<string>('PAYMENT_API_PAYMENTS_PATH', '/api/payments');

    if (!baseUrl || !token) {
      return [];
    }

    const url = `${baseUrl.replace(/\/$/, '')}${paymentsPath.startsWith('/') ? paymentsPath : `/${paymentsPath}`}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Ödeme API hatası (${response.status})`);
    }

    const payload = (await response.json()) as unknown;
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray((payload as { data?: unknown[] }).data)
        ? (payload as { data: unknown[] }).data
        : Array.isArray((payload as { items?: unknown[] }).items)
          ? (payload as { items: unknown[] }).items
          : [];

    return rows
      .filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null)
      .map((row) => mapExternalPayment(row));
  }
}
