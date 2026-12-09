import { Injectable, Logger } from '@nestjs/common';
import { EventSource, Person, Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { PersonRepository } from '../repositories/person.repository';
import {
  hasAttributionSignal,
  PersonTouchSnapshot,
  trimOrNull,
} from '../utils/canonical-person.util';
import { normalizeClickId } from '../utils/identity-normalizer.util';

@Injectable()
export class CanonicalPersonService {
  private readonly logger = new Logger(CanonicalPersonService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly personRepository: PersonRepository,
  ) {}

  async applyFromTouch(personId: string, snapshot: PersonTouchSnapshot): Promise<Person> {
    const person = await this.personRepository.findById(personId);
    if (!person) {
      throw new Error(`Person not found: ${personId}`);
    }

    const update: Prisma.PersonUpdateInput = {};
    const gaClientId = trimOrNull(snapshot.visitorId);
    const lastGaSessionId = trimOrNull(snapshot.sessionId);

    if (gaClientId && gaClientId !== person.gaClientId) {
      update.gaClientId = gaClientId;
    }
    if (lastGaSessionId) {
      update.lastGaSessionId = lastGaSessionId;
    }

    const shouldSetFirstTouch =
      !person.firstTouchAt &&
      (hasAttributionSignal(snapshot) || snapshot.source !== EventSource.MANUAL);

    if (shouldSetFirstTouch) {
      update.firstTouchAt = snapshot.occurredAt;
      update.firstTouchSource = snapshot.source;
      update.firstUtmSource = trimOrNull(snapshot.utmSource);
      update.firstUtmMedium = trimOrNull(snapshot.utmMedium);
      update.firstUtmCampaign = trimOrNull(snapshot.utmCampaign);
      update.firstUtmContent = trimOrNull(snapshot.utmContent);
      update.firstUtmTerm = trimOrNull(snapshot.utmTerm);
      update.firstGclid = normalizeClickId(snapshot.gclid);
      update.firstYclid = normalizeClickId(snapshot.yclid);
      update.firstFbclid = normalizeClickId(snapshot.fbclid);
      update.firstLandingUrl = trimOrNull(snapshot.landingUrl);
      update.firstReferrer = trimOrNull(snapshot.referrer);
      if (gaClientId) update.gaClientId = gaClientId;
      if (lastGaSessionId) update.lastGaSessionId = lastGaSessionId;
    }

    if (Object.keys(update).length === 0) {
      return person;
    }

    return this.personRepository.update(personId, update);
  }

  async backfillOrganization(organizationId: string) {
    const persons = await this.prisma.person.findMany({
      where: { organizationId, firstTouchAt: null },
      select: { id: true },
    });

    let updated = 0;

    for (const { id: personId } of persons) {
      const event = await this.prisma.marketingEvent.findFirst({
        where: {
          personId,
          OR: [
            { utmSource: { not: null } },
            { utmCampaign: { not: null } },
            { gclid: { not: null } },
            { yclid: { not: null } },
            { fbclid: { not: null } },
            { landingUrl: { not: null } },
            { referrer: { not: null } },
          ],
        },
        orderBy: { occurredAt: 'asc' },
      });

      if (event) {
        await this.applyFromTouch(personId, this.snapshotFromMarketingEvent(event));
        updated += 1;
        continue;
      }

      const fallback = await this.prisma.marketingEvent.findFirst({
        where: { personId },
        orderBy: { occurredAt: 'asc' },
      });
      if (fallback) {
        await this.applyFromTouch(personId, this.snapshotFromMarketingEvent(fallback));
        updated += 1;
      }
    }

    await this.prisma.person.updateMany({
      where: { organizationId },
      data: { attributionSyncedAt: new Date() },
    });

    this.logger.log(`Canonical Person backfill org=${organizationId} candidates=${persons.length} updated=${updated}`);

    return {
      organizationId,
      candidates: persons.length,
      updated,
      syncedAt: new Date().toISOString(),
    };
  }

  snapshotFromMarketingEvent(event: {
    occurredAt: Date;
    source: EventSource;
    utmSource?: string | null;
    utmMedium?: string | null;
    utmCampaign?: string | null;
    utmContent?: string | null;
    utmTerm?: string | null;
    gclid?: string | null;
    yclid?: string | null;
    fbclid?: string | null;
    landingUrl?: string | null;
    referrer?: string | null;
    sessionId?: string | null;
    visitorId?: string | null;
  }): PersonTouchSnapshot {
    return {
      occurredAt: event.occurredAt,
      source: event.source,
      utmSource: event.utmSource,
      utmMedium: event.utmMedium,
      utmCampaign: event.utmCampaign,
      utmContent: event.utmContent,
      utmTerm: event.utmTerm,
      gclid: event.gclid,
      yclid: event.yclid,
      fbclid: event.fbclid,
      landingUrl: event.landingUrl,
      referrer: event.referrer,
      sessionId: event.sessionId,
      visitorId: event.visitorId,
    };
  }
}
