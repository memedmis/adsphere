import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventSource, IdentityType } from '@prisma/client';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { LeadMatchingService } from '@/modules/identity/services/lead-matching.service';
import { IdentityLinkRepository } from '@/modules/identity/repositories/identity-link.repository';
import { normalizePhone, scopedIdentityValue } from '@/modules/identity/utils/identity-normalizer.util';
import type { ExternalQuoteRecord } from '../quotes/utils/quote-mapper.util';
import type { ExternalPaymentRecord } from '../payments/utils/payment-mapper.util';

type BitrixListResponse<T> = {
  result?: T[];
  next?: number;
  total?: number;
};

type BitrixContact = {
  ID: string;
  NAME?: string;
  LAST_NAME?: string;
  PHONE?: Array<{ VALUE?: string; VALUE_TYPE?: string }>;
  EMAIL?: Array<{ VALUE?: string }>;
};

type BitrixDeal = {
  ID: string;
  TITLE?: string;
  STAGE_SEMANTIC_ID?: string;
  OPPORTUNITY?: string | number;
  CURRENCY_ID?: string;
  CONTACT_ID?: string;
  DATE_CREATE?: string;
  DATE_MODIFY?: string;
  CLOSEDATE?: string;
};

@Injectable()
export class Bitrix24Service {
  private readonly logger = new Logger(Bitrix24Service.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly leadMatching: LeadMatchingService,
    private readonly identityLinkRepository: IdentityLinkRepository,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.getWebhookUrl());
  }

  getSetupInfo() {
    const url = this.getWebhookUrl();
    return {
      configured: Boolean(url),
      webhookUrl: url ? this.maskWebhookUrl(url) : undefined,
      syncDeals: this.configService.get<string>('BITRIX24_SYNC_DEALS') !== 'false',
    };
  }

  async syncContacts(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    this.ensureConfigured();

    let start = 0;
    let matched = 0;
    let created = 0;

    for (;;) {
      const batch = await this.callBitrix<BitrixContact>('crm.contact.list', {
        start,
        select: ['ID', 'NAME', 'LAST_NAME', 'PHONE', 'EMAIL'],
        filter: { '>ID': 0 },
      });

      const rows = batch.result ?? [];
      if (!rows.length) break;

      for (const contact of rows) {
        const phone = this.pickPrimaryPhone(contact.PHONE);
        const email = contact.EMAIL?.[0]?.VALUE?.trim();
        const displayName = [contact.NAME, contact.LAST_NAME].filter(Boolean).join(' ').trim();

        if (!phone && !email) continue;

        const { person, isNew } = await this.leadMatching.resolvePerson({
          organizationId,
          phone,
          email,
          displayName: displayName || undefined,
          externalContactId: String(contact.ID),
          crmId: scopedIdentityValue('bitrix', String(contact.ID)),
          source: EventSource.MANUAL,
        });

        await this.identityLinkRepository.upsert({
          organizationId,
          personId: person.id,
          type: IdentityType.CRM_ID,
          value: scopedIdentityValue('bitrix', String(contact.ID)),
          source: EventSource.MANUAL,
        });

        matched += 1;
        if (isNew) created += 1;
      }

      if (batch.next === undefined) break;
      start = batch.next;
    }

    return { matched, created };
  }

  /** @deprecated use fetchDealsAsQuotesAndPayments — kept so any other caller still compiles. */
  async fetchDealsAsQuotes(): Promise<ExternalQuoteRecord[]> {
    return (await this.fetchDealsAsQuotesAndPayments()).quotes;
  }

  /**
   * Tek Bitrix24 taramasında hem teklifleri hem de "won" (kazanıldı) aşamasına
   * geçmiş deal'lerden doğan ödemeleri üretir. Bitrix'te bir deal STAGE_SEMANTIC_ID='S'
   * (Won) olduğunda, CRM zaten o tutarın tahsil edildiğini kabul eder — bu yüzden
   * aynı tutarla eşleşen bir Payment kaydı otomatik oluşturulur; kullanıcı ayrıca
   * ödeme API'si/manuel tahsilat girmek zorunda kalmaz.
   */
  async fetchDealsAsQuotesAndPayments(): Promise<{
    quotes: ExternalQuoteRecord[];
    payments: ExternalPaymentRecord[];
  }> {
    this.ensureConfigured();

    if (this.configService.get<string>('BITRIX24_SYNC_DEALS') === 'false') {
      return { quotes: [], payments: [] };
    }

    let start = 0;
    const quotes: ExternalQuoteRecord[] = [];
    const payments: ExternalPaymentRecord[] = [];

    for (;;) {
      const batch = await this.callBitrix<BitrixDeal>('crm.deal.list', {
        start,
        select: [
          'ID',
          'TITLE',
          'STAGE_SEMANTIC_ID',
          'OPPORTUNITY',
          'CURRENCY_ID',
          'CONTACT_ID',
          'DATE_CREATE',
          'DATE_MODIFY',
          'CLOSEDATE',
        ],
        filter: { '>ID': 0 },
      });

      const rows = batch.result ?? [];
      if (!rows.length) break;

      for (const deal of rows) {
        const status = this.mapDealStatus(deal.STAGE_SEMANTIC_ID);
        const amount = Number(deal.OPPORTUNITY ?? 0);
        const currency = deal.CURRENCY_ID || 'TRY';
        const externalContactId = deal.CONTACT_ID ? String(deal.CONTACT_ID) : undefined;

        quotes.push({
          externalQuoteId: `bitrix-deal-${deal.ID}`,
          externalContactId,
          contactName: deal.TITLE,
          offering: deal.TITLE,
          amount,
          currency,
          status,
          quotedAt: deal.DATE_CREATE,
          sourceUpdatedAt: deal.DATE_MODIFY,
        });

        if (status === 'approved' && amount > 0) {
          payments.push({
            // Ayrı bir id uzayı: aynı deal'in quote id'siyle çakışmaz, tekrar sync'te
            // upsert edilir (idempotent) — çift ödeme kaydı oluşmaz.
            externalPaymentId: `bitrix-deal-payment-${deal.ID}`,
            externalQuoteId: `bitrix-deal-${deal.ID}`,
            externalContactId,
            contactName: deal.TITLE,
            offering: deal.TITLE,
            amount,
            currency,
            status: 'completed',
            paymentMethod: 'bitrix_crm',
            paidAt: deal.CLOSEDATE || deal.DATE_MODIFY,
            sourceUpdatedAt: deal.DATE_MODIFY,
          });
        }
      }

      if (batch.next === undefined) break;
      start = batch.next;
    }

    return { quotes, payments };
  }

  private mapDealStatus(stageSemantic?: string) {
    if (stageSemantic === 'S') return 'approved';
    if (stageSemantic === 'F') return 'rejected';
    return 'draft';
  }

  private pickPrimaryPhone(phones?: BitrixContact['PHONE']) {
    const mobile = phones?.find((p) => p.VALUE_TYPE === 'MOBILE')?.VALUE;
    const any = phones?.[0]?.VALUE;
    return normalizePhone(mobile || any);
  }

  private getWebhookUrl() {
    const url = this.configService.get<string>('BITRIX24_WEBHOOK_URL')?.trim();
    if (!url || url.startsWith('YOUR_')) return undefined;
    return url.endsWith('/') ? url : `${url}/`;
  }

  private ensureConfigured() {
    if (!this.isConfigured()) {
      throw new BadRequestException(
        'BITRIX24_WEBHOOK_URL .env dosyasında ayarlanmamış. Bitrix24 → Geliştirici → Gelen webhook URL ekleyin.',
      );
    }
  }

  private maskWebhookUrl(url: string) {
    const parts = url.replace(/\/$/, '').split('/');
    const token = parts.pop() || '';
    return `${parts.join('/')}/${token.slice(0, 4)}…`;
  }

  private async callBitrix<T>(method: string, body: Record<string, unknown>) {
    const base = this.getWebhookUrl();
    if (!base) throw new BadRequestException('Bitrix24 yapılandırılmamış');

    const url = `${base}${method}.json`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text();
      this.logger.error(`Bitrix24 ${method} ${response.status}: ${text.slice(0, 300)}`);
      throw new BadRequestException(`Bitrix24 API hatası (${response.status})`);
    }

    return (await response.json()) as BitrixListResponse<T>;
  }
}
