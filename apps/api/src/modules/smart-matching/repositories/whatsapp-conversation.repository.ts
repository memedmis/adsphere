import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

export interface UpsertWhatsAppInput {
  organizationId: string;
  personId?: string | null;
  phone: string;
  displayName?: string;
  conversationId?: string;
  chatId?: string;
  firstMessageAt?: Date;
  lastMessageAt?: Date;
  tags?: string[];
  agentName?: string;
  marketingEventId?: string;
  matchDecisionId?: string;
  matchScore?: number;
  payload?: Record<string, unknown>;
}

@Injectable()
export class WhatsAppConversationRepository {
  constructor(private readonly prisma: PrismaService) {}

  upsert(data: UpsertWhatsAppInput) {
    const key = data.conversationId ?? `phone:${data.phone}`;
    return this.prisma.whatsAppConversation.upsert({
      where: {
        organizationId_conversationId: {
          organizationId: data.organizationId,
          conversationId: key,
        },
      },
      create: {
        organizationId: data.organizationId,
        personId: data.personId ?? null,
        phone: data.phone,
        displayName: data.displayName,
        conversationId: key,
        chatId: data.chatId,
        firstMessageAt: data.firstMessageAt,
        lastMessageAt: data.lastMessageAt,
        tags: data.tags ? (data.tags as unknown as Prisma.InputJsonValue) : undefined,
        agentName: data.agentName,
        marketingEventId: data.marketingEventId,
        matchDecisionId: data.matchDecisionId,
        matchScore: data.matchScore,
        payload: data.payload as Prisma.InputJsonValue | undefined,
      },
      update: {
        personId: data.personId ?? undefined,
        displayName: data.displayName,
        chatId: data.chatId,
        lastMessageAt: data.lastMessageAt ?? undefined,
        firstMessageAt: data.firstMessageAt ?? undefined,
        tags: data.tags ? (data.tags as unknown as Prisma.InputJsonValue) : undefined,
        agentName: data.agentName,
        marketingEventId: data.marketingEventId,
        matchDecisionId: data.matchDecisionId,
        matchScore: data.matchScore,
        payload: data.payload as Prisma.InputJsonValue | undefined,
      },
    });
  }

  findRecentClick(
    organizationId: string,
    before: Date,
    filters: { phone?: string; sessionId?: string; gclid?: string },
  ) {
    const windowStart = new Date(before.getTime() - 15 * 60 * 1000);
    const or: Array<Record<string, string>> = [];
    if (filters.phone) or.push({ phone: filters.phone });
    if (filters.sessionId) or.push({ sessionId: filters.sessionId });
    if (filters.gclid) or.push({ gclid: filters.gclid });

    return this.prisma.marketingEvent.findFirst({
      where: {
        organizationId,
        eventType: 'WHATSAPP_CLICK',
        occurredAt: { gte: windowStart, lte: before },
        ...(or.length ? { OR: or } : {}),
      },
      orderBy: { occurredAt: 'desc' },
    });
  }

  listUnmatched(organizationId: string, limit = 20) {
    return this.prisma.whatsAppConversation.findMany({
      where: { organizationId, personId: null },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    });
  }

  listByPerson(personId: string) {
    return this.prisma.whatsAppConversation.findMany({
      where: { personId },
      orderBy: { firstMessageAt: 'desc' },
    });
  }
}
