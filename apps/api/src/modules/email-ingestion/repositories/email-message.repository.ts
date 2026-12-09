import { Injectable } from '@nestjs/common';
import { EmailParseStatus } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { RawMailMessage } from '../types/parsed-form-lead.types';

@Injectable()
export class EmailMessageRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByMessageId(organizationId: string, messageId: string) {
    return this.prisma.emailMessage.findUnique({
      where: { organizationId_messageId: { organizationId, messageId } },
    });
  }

  createPending(organizationId: string, mail: RawMailMessage) {
    return this.prisma.emailMessage.create({
      data: {
        organizationId,
        messageId: mail.messageId,
        subject: mail.subject,
        fromAddress: mail.fromAddress,
        receivedAt: mail.receivedAt,
        rawBody: mail.rawBody,
        textBody: mail.textBody,
        htmlBody: mail.htmlBody,
        parseStatus: EmailParseStatus.PENDING,
      },
    });
  }

  markDuplicate(id: string) {
    return this.prisma.emailMessage.update({
      where: { id },
      data: {
        parseStatus: EmailParseStatus.DUPLICATE,
        processedAt: new Date(),
      },
    });
  }

  markParsed(id: string, data: {
    parserId: string;
    parsedPayload: Record<string, unknown>;
    personId: string;
    marketingEventId: string;
  }) {
    return this.prisma.emailMessage.update({
      where: { id },
      data: {
        parserId: data.parserId,
        parsedPayload: data.parsedPayload as object,
        personId: data.personId,
        marketingEventId: data.marketingEventId,
        parseStatus: EmailParseStatus.PARSED,
        processedAt: new Date(),
        errorMessage: null,
      },
    });
  }

  markFailed(id: string, errorMessage: string) {
    return this.prisma.emailMessage.update({
      where: { id },
      data: {
        parseStatus: EmailParseStatus.FAILED,
        errorMessage,
        processedAt: new Date(),
      },
    });
  }

  listRecent(organizationId: string, limit = 20) {
    return this.prisma.emailMessage.findMany({
      where: { organizationId },
      orderBy: { receivedAt: 'desc' },
      take: limit,
    });
  }

  stats(organizationId: string) {
    return this.prisma.emailMessage.groupBy({
      by: ['parseStatus'],
      where: { organizationId },
      _count: { _all: true },
    });
  }
}
