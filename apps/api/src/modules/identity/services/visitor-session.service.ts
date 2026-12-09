import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class VisitorSessionService {
  constructor(private readonly prisma: PrismaService) {}

  async capture(input: {
    organizationId: string;
    personId: string;
    anonymousId?: string;
    sessionId?: string;
    occurredAt: Date;
    gaClientId?: string;
    gclid?: string;
    gbraid?: string;
    wbraid?: string;
    msclkid?: string;
    fbclid?: string;
    ttclid?: string;
    fingerprint?: string;
    landingPage?: string;
    referrer?: string;
    userAgent?: string;
    ip?: string;
  }) {
    if (!input.anonymousId) return { visitor: null, session: null };
    const visitor = await this.prisma.visitor.upsert({
      where: { organizationId_anonymousId: { organizationId: input.organizationId, anonymousId: input.anonymousId } },
      create: {
        organizationId: input.organizationId,
        personId: input.personId,
        anonymousId: input.anonymousId,
        gaClientId: input.gaClientId,
        gclid: input.gclid,
        gbraid: input.gbraid,
        wbraid: input.wbraid,
        msclkid: input.msclkid,
        fbclid: input.fbclid,
        ttclid: input.ttclid,
        deviceFingerprint: input.fingerprint,
        firstSeenAt: input.occurredAt,
        lastSeenAt: input.occurredAt,
      },
      update: {
        personId: input.personId,
        lastSeenAt: input.occurredAt,
        gaClientId: input.gaClientId,
        gclid: input.gclid,
        gbraid: input.gbraid,
        wbraid: input.wbraid,
        msclkid: input.msclkid,
        fbclid: input.fbclid,
        ttclid: input.ttclid,
        deviceFingerprint: input.fingerprint,
      },
    });
    if (!input.sessionId) return { visitor, session: null };
    const session = await this.prisma.session.upsert({
      where: {
        organizationId_externalSessionId: {
          organizationId: input.organizationId,
          externalSessionId: input.sessionId,
        },
      },
      create: {
        organizationId: input.organizationId,
        visitorId: visitor.id,
        externalSessionId: input.sessionId,
        startedAt: input.occurredAt,
        landingPage: input.landingPage,
        referrer: input.referrer,
        userAgent: input.userAgent,
        ip: input.ip,
      },
      update: {
        endedAt: input.occurredAt,
        landingPage: input.landingPage,
        referrer: input.referrer,
        userAgent: input.userAgent,
        ip: input.ip,
      },
    });
    return { visitor, session };
  }
}
