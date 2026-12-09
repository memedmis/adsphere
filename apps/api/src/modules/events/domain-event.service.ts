import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { RequestContext } from '@/common/context/request-context';

@Injectable()
export class DomainEventService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: {
    organizationId: string;
    aggregateType: string;
    aggregateId: string;
    eventType: string;
    payload: Record<string, unknown>;
    idempotencyKey: string;
    occurredAt?: Date;
    correlationId?: string;
    causationId?: string;
  }, client?: Prisma.TransactionClient) {
    const db = client ?? this.prisma;
    const event = await db.domainEvent.upsert({
      where: {
        organizationId_idempotencyKey: {
          organizationId: input.organizationId,
          idempotencyKey: input.idempotencyKey,
        },
      },
      create: {
        organizationId: input.organizationId,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        eventType: input.eventType,
        payload: input.payload as Prisma.InputJsonValue,
        idempotencyKey: input.idempotencyKey,
        occurredAt: input.occurredAt ?? new Date(),
        correlationId: input.correlationId ?? RequestContext.correlationId(),
        causationId: input.causationId,
        outboxEvents: {
          create: {
            organizationId: input.organizationId,
            topic: input.eventType,
            payload: input.payload as Prisma.InputJsonValue,
          },
        },
      },
      update: {},
    });
    return event;
  }
}
