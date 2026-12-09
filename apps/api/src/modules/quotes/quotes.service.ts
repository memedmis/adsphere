import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  EventSource,
  MarketingEventType,
  QuoteStatus,
} from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { LeadMatchingService } from '@/modules/identity/services/lead-matching.service';
import { CanonicalPersonService } from '@/modules/identity/services/canonical-person.service';
import { normalizeEmail, normalizePhone } from '@/modules/identity/utils/identity-normalizer.util';
import { TouchpointRepository } from '@/modules/events/repositories/touchpoint.repository';
import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';
import { QuoteRepository } from './repositories/quote.repository';
import { QuoteApiService } from './services/quote-api.service';
import { Bitrix24Service } from '../bitrix24/bitrix24.service';
import { PaymentsService } from '../payments/payments.service';
import { AttributionService } from '../attribution/attribution.service';
import { AttributionSnapshotEntity } from '@prisma/client';
import { DomainEventService } from '@/modules/events/domain-event.service';
import {
  ExternalQuoteRecord,
  mapExternalQuote,
  parseCsvQuotes,
  parseQuoteStatus,
} from './utils/quote-mapper.util';

@Injectable()
export class QuotesService {
  private readonly logger = new Logger(QuotesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly quoteRepository: QuoteRepository,
    private readonly quoteApiService: QuoteApiService,
    private readonly bitrix24Service: Bitrix24Service,
    private readonly paymentsService: PaymentsService,
    private readonly leadMatching: LeadMatchingService,
    private readonly canonicalPersonService: CanonicalPersonService,
    private readonly touchpointRepository: TouchpointRepository,
    private readonly cacheService: EnterpriseCacheService,
    private readonly attributionService: AttributionService,
    private readonly domainEvents: DomainEventService,
  ) {}

  getSetup(organizationId: string, userId: string) {
    void organizationId;
    void userId;
    return {
      ...this.quoteApiService.getSetupInfo(),
      bitrix24: this.bitrix24Service.getSetupInfo(),
    };
  }

  async list(organizationId: string, userId: string, status?: QuoteStatus) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const [items, summary] = await Promise.all([
      this.quoteRepository.listByOrganization(organizationId, { status }),
      this.quoteRepository.getSummary(organizationId),
    ]);
    return { items, summary };
  }

  async syncFromApi(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const records = await this.quoteApiService.fetchQuotes();
    return this.importRecords(organizationId, records);
  }

  async syncFromApiScheduled(organizationId: string) {
    const records = await this.quoteApiService.fetchQuotes();
    return this.importRecords(organizationId, records);
  }

  async syncFromBitrix24(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const { quotes: records, payments } = await this.bitrix24Service.fetchDealsAsQuotesAndPayments();
    if (!records.length) {
      return {
        processed: 0,
        created: 0,
        updated: 0,
        matched: 0,
        message: 'Bitrix24 deal kaydı bulunamadı veya BITRIX24_SYNC_DEALS=false',
        payments: { processed: 0, created: 0, updated: 0 },
      };
    }
    const quoteResult = await this.importRecords(organizationId, records);

    // "Won" (tamamlandı) aşamasındaki deal'ler için otomatik ödeme kaydı: kullanıcı
    // Bitrix'te deal'i kazandıysa, o tutar zaten tahsil edilmiş kabul edilir.
    const paymentResult = payments.length
      ? await this.paymentsService.importRecords(organizationId, payments)
      : { processed: 0, created: 0, updated: 0, matched: 0, failed: 0, errors: [] };

    return { ...quoteResult, payments: paymentResult };
  }

  async importCsv(organizationId: string, userId: string, csv: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const records = parseCsvQuotes(csv);
    return this.importRecords(organizationId, records);
  }

  async importSingle(organizationId: string, userId: string, body: Record<string, unknown>) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const record = mapExternalQuote(body);
    return this.importRecords(organizationId, [record]);
  }

  async getById(quoteId: string, userId: string) {
    const quote = await this.quoteRepository.findById(quoteId);
    if (!quote) throw new NotFoundException('Teklif bulunamadı');
    await this.organizationAccess.verifyAccess(quote.organizationId, userId);
    return quote;
  }

  private async importRecords(organizationId: string, records: ExternalQuoteRecord[]) {
    let created = 0;
    let updated = 0;
    let matched = 0;
    const errors: Array<{ externalQuoteId: string; message: string }> = [];

    await this.touchpointRepository.dedupeConversionTouchpoints(organizationId);

    for (const record of records) {
      if (!record.externalQuoteId) continue;

      try {
        const result = await this.importSingleRecord(organizationId, record);
        matched += 1;
        if (result.existing) updated += 1;
        else created += 1;
      } catch (error) {
        // One broken record must not abort the whole import run.
        const message = error instanceof Error ? error.message : 'Quote import failed';
        this.logger.error(
          `Quote import failed org=${organizationId} quote=${record.externalQuoteId}: ${message}`,
        );
        errors.push({ externalQuoteId: record.externalQuoteId, message });
      }
    }

    if (created > 0 || updated > 0) {
      await this.cacheService.invalidateOrganization(organizationId);
    }

    return {
      processed: records.length,
      created,
      updated,
      matched,
      failed: errors.length,
      errors,
    };
  }

  private async importSingleRecord(organizationId: string, record: ExternalQuoteRecord) {
    const phone = normalizePhone(record.phone);
    const email = normalizeEmail(record.email);
    const quotedAt = record.quotedAt ? new Date(record.quotedAt) : new Date();
    const status = parseQuoteStatus(record.status);

    const { person } = await this.leadMatching.resolvePerson({
      organizationId,
      phone,
      email,
      externalContactId: record.externalContactId,
      displayName: record.contactName,
      source: EventSource.QUOTE_SYSTEM,
      occurredAt: quotedAt,
    });

    const existing = await this.prisma.quote.findUnique({
      where: {
        organizationId_externalQuoteId: {
          organizationId,
          externalQuoteId: record.externalQuoteId,
        },
      },
    });

    // Quote + touchpoint + timeline are one atomic unit: a crash mid-way must
    // not leave a quote without its timeline projection.
    await this.prisma.$transaction(async (tx) => {
      const quote = await this.quoteRepository.upsert(
        {
          organizationId,
          personId: person.id,
          externalQuoteId: record.externalQuoteId,
          externalContactId: record.externalContactId,
          contactName: record.contactName,
          phone,
          email,
          offering: record.offering,
          lineItem: record.lineItem,
          doctor: record.doctor,
          coordinator: record.coordinator,
          amount: record.amount ?? 0,
          currency: record.currency ?? 'TRY',
          discount: record.discount ?? 0,
          status,
          cancelReason: record.cancelReason,
          quotedAt,
          sourceUpdatedAt: record.sourceUpdatedAt ? new Date(record.sourceUpdatedAt) : undefined,
          rawPayload: record.raw,
          lineItems: record.lineItems?.map((item) => ({
            name: item.name,
            amount: item.amount ?? 0,
            quantity: item.quantity ?? 1,
          })),
        },
        tx,
      );

      await this.touchpointRepository.upsertForQuote(
        {
          organizationId,
          personId: person.id,
          quoteId: quote.id,
          source: EventSource.QUOTE_SYSTEM,
          eventType: this.statusToEventType(status),
          title: this.quoteTouchpointTitle(status, record),
          description: [
            record.offering,
            record.amount ? `${record.amount} ${record.currency ?? 'TRY'}` : undefined,
            record.doctor ? `Dr: ${record.doctor}` : undefined,
          ]
            .filter(Boolean)
            .join(' · '),
          occurredAt: quotedAt,
          metadata: {
            externalQuoteId: record.externalQuoteId,
            status,
          },
        },
        tx,
      );
      await this.domainEvents.record(
        {
          organizationId,
          aggregateType: 'Quote',
          aggregateId: quote.id,
          eventType: existing ? 'QuoteUpdated' : 'QuoteCreated',
          payload: { personId: person.id, status, amount: record.amount ?? 0 },
          idempotencyKey: `quote:${quote.id}:${status}`,
          occurredAt: quotedAt,
        },
        tx,
      );
    });

    const linkResult = await this.touchpointRepository.linkOrphanMarketingEvents(
      organizationId,
      person.id,
      phone,
      email,
    );
    if (linkResult.earliestEvent) {
      await this.canonicalPersonService.applyFromTouch(
        person.id,
        this.canonicalPersonService.snapshotFromMarketingEvent(linkResult.earliestEvent),
      );
    }

    await this.leadMatching.refreshPersonQuoteTotals(person.id);

    await this.attributionService.createSnapshot({
      organizationId,
      personId: person.id,
      entityType: AttributionSnapshotEntity.QUOTE,
      entityId: record.externalQuoteId,
      source: 'quote_sync',
    });
    return { existing: Boolean(existing) };
  }

  private statusToEventType(status: QuoteStatus): MarketingEventType {
    switch (status) {
      case QuoteStatus.APPROVED:
        return MarketingEventType.QUOTE_APPROVED;
      case QuoteStatus.REJECTED:
        return MarketingEventType.QUOTE_REJECTED;
      case QuoteStatus.CANCELLED:
        return MarketingEventType.QUOTE_CANCELLED;
      default:
        return MarketingEventType.QUOTE_CREATED;
    }
  }

  private quoteTouchpointTitle(status: QuoteStatus, record: ExternalQuoteRecord) {
    const name = record.contactName || record.externalQuoteId;
    switch (status) {
      case QuoteStatus.APPROVED:
        return `Teklif onaylandı — ${name}`;
      case QuoteStatus.REJECTED:
        return `Teklif reddedildi — ${name}`;
      case QuoteStatus.CANCELLED:
        return `Teklif iptal — ${name}`;
      default:
        return `Teklif oluşturuldu — ${name}`;
    }
  }
}
