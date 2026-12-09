import { Injectable } from '@nestjs/common';
import { Prisma, QuoteStatus } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class QuoteRepository {
  constructor(private readonly prisma: PrismaService) {}

  upsert(
    data: {
      organizationId: string;
      personId?: string;
      externalQuoteId: string;
      externalContactId?: string;
      contactName?: string;
      phone?: string;
      email?: string;
      offering?: string;
      lineItem?: string;
      doctor?: string;
      coordinator?: string;
      amount: number;
      currency: string;
      discount: number;
      status: QuoteStatus;
      cancelReason?: string;
      quotedAt: Date;
      sourceUpdatedAt?: Date;
      rawPayload?: Record<string, unknown>;
      lineItems?: Array<{ name: string; amount: number; quantity: number }>;
    },
    client?: Prisma.TransactionClient,
  ) {
    // When called inside an outer transaction, reuse it instead of nesting.
    const run = async (tx: Prisma.TransactionClient) => {
      const quote = await tx.quote.upsert({
        where: {
          organizationId_externalQuoteId: {
            organizationId: data.organizationId,
            externalQuoteId: data.externalQuoteId,
          },
        },
        create: {
          organizationId: data.organizationId,
          personId: data.personId,
          externalQuoteId: data.externalQuoteId,
          externalContactId: data.externalContactId,
          contactName: data.contactName,
          phone: data.phone,
          email: data.email,
          offering: data.offering,
          lineItem: data.lineItem,
          doctor: data.doctor,
          coordinator: data.coordinator,
          amount: data.amount,
          currency: data.currency,
          discount: data.discount,
          status: data.status,
          cancelReason: data.cancelReason,
          quotedAt: data.quotedAt,
          sourceUpdatedAt: data.sourceUpdatedAt,
          rawPayload: data.rawPayload as object | undefined,
        },
        update: {
          personId: data.personId,
          externalContactId: data.externalContactId,
          contactName: data.contactName,
          phone: data.phone,
          email: data.email,
          offering: data.offering,
          lineItem: data.lineItem,
          doctor: data.doctor,
          coordinator: data.coordinator,
          amount: data.amount,
          currency: data.currency,
          discount: data.discount,
          status: data.status,
          cancelReason: data.cancelReason,
          quotedAt: data.quotedAt,
          sourceUpdatedAt: data.sourceUpdatedAt,
          rawPayload: data.rawPayload as object | undefined,
          syncedAt: new Date(),
        },
      });

      if (data.lineItems?.length) {
        await tx.quoteLineItem.deleteMany({ where: { quoteId: quote.id } });
        await tx.quoteLineItem.createMany({
          data: data.lineItems.map((item) => ({
            quoteId: quote.id,
            name: item.name,
            amount: item.amount,
            quantity: item.quantity,
          })),
        });
      }

      return quote;
    };

    if (client) return run(client);
    return this.prisma.$transaction(run);
  }

  listByOrganization(organizationId: string, options?: { status?: QuoteStatus; limit?: number }) {
    return this.prisma.quote.findMany({
      where: {
        organizationId,
        ...(options?.status ? { status: options.status } : {}),
      },
      orderBy: { quotedAt: 'desc' },
      take: options?.limit ?? 100,
      include: {
        person: { select: { id: true, displayName: true, primaryPhone: true } },
        lineItems: true,
      },
    });
  }

  findById(id: string) {
    return this.prisma.quote.findUnique({
      where: { id },
      include: { person: true, lineItems: true, touchpoints: true },
    });
  }

  getSummary(organizationId: string) {
    return this.prisma.quote.groupBy({
      by: ['status'],
      where: { organizationId },
      _count: { _all: true },
      _sum: { amount: true, discount: true },
    });
  }
}
