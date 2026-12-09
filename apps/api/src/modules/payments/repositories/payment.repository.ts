import { Injectable } from '@nestjs/common';
import { PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class PaymentRepository {
  constructor(private readonly prisma: PrismaService) {}

  upsert(
    data: {
      organizationId: string;
      personId?: string;
      quoteId?: string;
      externalPaymentId: string;
      externalContactId?: string;
      contactName?: string;
      phone?: string;
      email?: string;
      offering?: string;
      doctor?: string;
      amount: number;
      currency: string;
      status: PaymentStatus;
      paymentMethod?: string;
      paidAt: Date;
      sourceUpdatedAt?: Date;
      rawPayload?: Record<string, unknown>;
    },
    client?: Prisma.TransactionClient,
  ) {
    const db = client ?? this.prisma;
    return db.payment.upsert({
      where: {
        organizationId_externalPaymentId: {
          organizationId: data.organizationId,
          externalPaymentId: data.externalPaymentId,
        },
      },
      create: {
        organizationId: data.organizationId,
        personId: data.personId,
        quoteId: data.quoteId,
        externalPaymentId: data.externalPaymentId,
        externalContactId: data.externalContactId,
        contactName: data.contactName,
        phone: data.phone,
        email: data.email,
        offering: data.offering,
        doctor: data.doctor,
        amount: data.amount,
        currency: data.currency,
        status: data.status,
        paymentMethod: data.paymentMethod,
        paidAt: data.paidAt,
        sourceUpdatedAt: data.sourceUpdatedAt,
        rawPayload: data.rawPayload as object | undefined,
      },
      update: {
        personId: data.personId,
        quoteId: data.quoteId,
        externalContactId: data.externalContactId,
        contactName: data.contactName,
        phone: data.phone,
        email: data.email,
        offering: data.offering,
        doctor: data.doctor,
        amount: data.amount,
        currency: data.currency,
        status: data.status,
        paymentMethod: data.paymentMethod,
        paidAt: data.paidAt,
        sourceUpdatedAt: data.sourceUpdatedAt,
        rawPayload: data.rawPayload as object | undefined,
        syncedAt: new Date(),
      },
    });
  }

  listByOrganization(organizationId: string, options?: { status?: PaymentStatus; limit?: number }) {
    return this.prisma.payment.findMany({
      where: {
        organizationId,
        ...(options?.status ? { status: options.status } : {}),
      },
      orderBy: { paidAt: 'desc' },
      take: options?.limit ?? 100,
      include: {
        person: { select: { id: true, displayName: true, primaryPhone: true } },
        quote: { select: { id: true, externalQuoteId: true, offering: true } },
      },
    });
  }

  findById(id: string) {
    return this.prisma.payment.findUnique({
      where: { id },
      include: { person: true, quote: true, touchpoints: true },
    });
  }

  getSummary(organizationId: string) {
    return this.prisma.payment.groupBy({
      by: ['status'],
      where: { organizationId },
      _count: { _all: true },
      _sum: { amount: true },
    });
  }
}
