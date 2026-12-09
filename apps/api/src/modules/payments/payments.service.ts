import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  EventSource,
  MarketingEventType,
  PaymentStatus,
} from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { LeadMatchingService } from '@/modules/identity/services/lead-matching.service';
import { normalizeEmail, normalizePhone } from '@/modules/identity/utils/identity-normalizer.util';
import { TouchpointRepository } from '@/modules/events/repositories/touchpoint.repository';
import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';
import { PaymentRepository } from './repositories/payment.repository';
import { PaymentApiService } from './services/payment-api.service';
import { AttributionService } from '../attribution/attribution.service';
import { AttributionSnapshotEntity } from '@prisma/client';
import { DomainEventService } from '@/modules/events/domain-event.service';
import {
  ExternalPaymentRecord,
  mapExternalPayment,
  parseCsvPayments,
  parsePaymentStatus,
} from './utils/payment-mapper.util';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly paymentRepository: PaymentRepository,
    private readonly paymentApiService: PaymentApiService,
    private readonly leadMatching: LeadMatchingService,
    private readonly touchpointRepository: TouchpointRepository,
    private readonly cacheService: EnterpriseCacheService,
    private readonly attributionService: AttributionService,
    private readonly domainEvents: DomainEventService,
  ) {}

  getSetup(organizationId: string, userId: string) {
    void organizationId;
    void userId;
    return this.paymentApiService.getSetupInfo();
  }

  async list(organizationId: string, userId: string, status?: PaymentStatus) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const [items, summary] = await Promise.all([
      this.paymentRepository.listByOrganization(organizationId, { status }),
      this.paymentRepository.getSummary(organizationId),
    ]);
    return { items, summary };
  }

  async syncFromApi(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const records = await this.paymentApiService.fetchPayments();
    return this.importRecords(organizationId, records);
  }

  async syncFromApiScheduled(organizationId: string) {
    const records = await this.paymentApiService.fetchPayments();
    if (!records.length) {
      return {
        processed: 0,
        created: 0,
        updated: 0,
        matched: 0,
        message: 'Ödeme API yapılandırılmamış veya kayıt yok',
      };
    }
    return this.importRecords(organizationId, records);
  }

  async importCsv(organizationId: string, userId: string, csv: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const records = parseCsvPayments(csv);
    return this.importRecords(organizationId, records);
  }

  async importSingle(organizationId: string, userId: string, body: Record<string, unknown>) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const record = mapExternalPayment(body);
    return this.importRecords(organizationId, [record]);
  }

  async getById(paymentId: string, userId: string) {
    const payment = await this.paymentRepository.findById(paymentId);
    if (!payment) throw new NotFoundException('Ödeme bulunamadı');
    await this.organizationAccess.verifyAccess(payment.organizationId, userId);
    return payment;
  }

  /** Public: also used by QuotesService to record payments derived from Bitrix24
   * "won" deals, since org access there is already verified by the caller. */
  async importRecords(organizationId: string, records: ExternalPaymentRecord[]) {
    let created = 0;
    let updated = 0;
    let matched = 0;
    const errors: Array<{ externalPaymentId: string; message: string }> = [];

    for (const record of records) {
      if (!record.externalPaymentId) continue;

      try {
        const result = await this.importSingleRecord(organizationId, record);
        matched += 1;
        if (result.existing) updated += 1;
        else created += 1;
      } catch (error) {
        // One broken record must not abort the whole import run.
        const message = error instanceof Error ? error.message : 'Payment import failed';
        this.logger.error(
          `Payment import failed org=${organizationId} payment=${record.externalPaymentId}: ${message}`,
        );
        errors.push({ externalPaymentId: record.externalPaymentId, message });
      }
    }

    if (created > 0 || updated > 0) {
      await this.cacheService.invalidateOrganization(organizationId);
    }

    return { processed: records.length, created, updated, matched, failed: errors.length, errors };
  }

  private async importSingleRecord(organizationId: string, record: ExternalPaymentRecord) {
    const phone = normalizePhone(record.phone);
    const email = normalizeEmail(record.email);
    const paidAt = record.paidAt ? new Date(record.paidAt) : new Date();
    const status = parsePaymentStatus(record.status);

    const { person } = await this.leadMatching.resolvePerson({
      organizationId,
      phone,
      email,
      externalContactId: record.externalContactId,
      displayName: record.contactName,
      source: EventSource.PAYMENT_API,
      occurredAt: paidAt,
    });

    let quoteId: string | undefined;
    if (record.externalQuoteId) {
      const quote = await this.prisma.quote.findUnique({
        where: {
          organizationId_externalQuoteId: {
            organizationId,
            externalQuoteId: record.externalQuoteId,
          },
        },
      });
      quoteId = quote?.id;
    }

    const existing = await this.prisma.payment.findUnique({
      where: {
        organizationId_externalPaymentId: {
          organizationId,
          externalPaymentId: record.externalPaymentId,
        },
      },
    });

    // Payment + touchpoint + timeline are one atomic unit: revenue must never
    // exist without its timeline projection (or vice versa).
    await this.prisma.$transaction(async (tx) => {
      const payment = await this.paymentRepository.upsert(
        {
          organizationId,
          personId: person.id,
          quoteId,
          externalPaymentId: record.externalPaymentId,
          externalContactId: record.externalContactId,
          contactName: record.contactName,
          phone,
          email,
          offering: record.offering,
          doctor: record.doctor,
          amount: record.amount ?? 0,
          currency: record.currency ?? 'TRY',
          status,
          paymentMethod: record.paymentMethod,
          paidAt,
          sourceUpdatedAt: record.sourceUpdatedAt ? new Date(record.sourceUpdatedAt) : undefined,
          rawPayload: record.raw,
        },
        tx,
      );

      if (status === PaymentStatus.COMPLETED) {
        await this.touchpointRepository.upsertForPayment(
          {
            organizationId,
            personId: person.id,
            paymentId: payment.id,
            source: EventSource.PAYMENT_API,
            eventType: MarketingEventType.PAYMENT_RECEIVED,
            title: `Ödeme alındı — ${record.contactName || phone || record.externalPaymentId}`,
            description: [
              record.offering,
              record.amount ? `${record.amount} ${record.currency ?? 'TRY'}` : undefined,
              record.paymentMethod,
            ]
              .filter(Boolean)
              .join(' · '),
            occurredAt: paidAt,
            metadata: {
              externalPaymentId: record.externalPaymentId,
              status,
            },
          },
          tx,
        );
        await this.domainEvents.record(
          {
            organizationId,
            aggregateType: 'Payment',
            aggregateId: payment.id,
            eventType: 'PaymentReceived',
            payload: { personId: person.id, amount: record.amount ?? 0, currency: record.currency ?? 'TRY' },
            idempotencyKey: `payment:${payment.id}:received`,
            occurredAt: paidAt,
          },
          tx,
        );
      }
    });

    await this.leadMatching.refreshPersonPaymentTotals(person.id);

    if (status === PaymentStatus.COMPLETED) {
      await this.attributionService.createSnapshot({
        organizationId,
        personId: person.id,
        entityType: AttributionSnapshotEntity.PAYMENT,
        entityId: record.externalPaymentId,
        source: 'payment_sync',
      });
    }

    return { existing: Boolean(existing) };
  }
}
