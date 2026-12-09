import { Injectable } from '@nestjs/common';
import { EventSource, IdentityType, MatchConfidence } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class IdentityLinkRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByTypeValue(organizationId: string, type: IdentityType, value: string) {
    return this.prisma.identityLink.findUnique({
      where: {
        organizationId_type_value: { organizationId, type, value },
      },
      include: { person: true },
    });
  }

  findManyBySignals(organizationId: string, signals: Array<{ type: IdentityType; value: string }>) {
    if (!signals.length) return Promise.resolve([]);

    return this.prisma.identityLink.findMany({
      where: {
        organizationId,
        OR: signals.map((signal) => ({
          type: signal.type,
          value: signal.value,
        })),
      },
      include: { person: true },
    });
  }

  findAllForPerson(personId: string) {
    return this.prisma.identityLink.findMany({ where: { personId } });
  }

  upsert(data: {
    organizationId: string;
    personId: string;
    type: IdentityType;
    value: string;
    confidence?: MatchConfidence;
    source?: EventSource;
  }) {
    return this.prisma.identityLink.upsert({
      where: {
        organizationId_type_value: {
          organizationId: data.organizationId,
          type: data.type,
          value: data.value,
        },
      },
      create: {
        organizationId: data.organizationId,
        personId: data.personId,
        type: data.type,
        value: data.value,
        confidence: data.confidence ?? MatchConfidence.EXACT,
        source: data.source,
      },
      update: {
        personId: data.personId,
        confidence: data.confidence ?? MatchConfidence.EXACT,
        source: data.source,
      },
    });
  }
}
