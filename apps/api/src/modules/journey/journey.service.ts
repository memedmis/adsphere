import { Injectable, NotFoundException } from '@nestjs/common';
import { QuoteStatus, TimelineEntryKind } from '@prisma/client';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { OrganizationRepository } from '@/modules/organizations/repositories/organization.repository';
import { PersonRepository } from '@/modules/identity/repositories/person.repository';
import { TimelineRepository } from '@/modules/events/repositories/timeline.repository';
import { TouchpointRepository } from '@/modules/events/repositories/touchpoint.repository';
import { QuoteRepository } from '@/modules/quotes/repositories/quote.repository';
import { IdentityLinkRepository } from '@/modules/identity/repositories/identity-link.repository';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';
import { isDemoPersonId } from '@/infrastructure/demo/demo-data.constants';

@Injectable()
export class JourneyService {
  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly organizationRepository: OrganizationRepository,
    private readonly personRepository: PersonRepository,
    private readonly timelineRepository: TimelineRepository,
    private readonly touchpointRepository: TouchpointRepository,
    private readonly quoteRepository: QuoteRepository,
    private readonly identityLinkRepository: IdentityLinkRepository,
    private readonly demoData: DemoDataService,
  ) {}

  async listPersons(organizationId: string, userId: string, search?: string, page = 1) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const limit = 25;
    const offset = (page - 1) * limit;

    if (this.demoData.isEnabled()) {
      const [items, total] = await Promise.all([
        this.personRepository.findByOrganization(organizationId, { search, limit, offset }),
        this.personRepository.countByOrganization(organizationId, search),
      ]);

      if (total === 0) {
        return this.demoData.getPersonsList(organizationId, { search, limit, page });
      }

      return {
        items,
        total,
        page,
        pageSize: limit,
        totalPages: Math.ceil(total / limit),
      };
    }

    const [items, total] = await Promise.all([
      this.personRepository.findByOrganization(organizationId, { search, limit, offset }),
      this.personRepository.countByOrganization(organizationId, search),
    ]);
    return {
      items,
      total,
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getPersonJourney(personId: string, userId: string) {
    if (this.demoData.isEnabled() && isDemoPersonId(personId)) {
      const orgs = await this.organizationRepository.findByUserId(userId);
      if (!orgs.length && userId !== 'system') {
        throw new NotFoundException('Kişi bulunamadı');
      }
      const organizationId = orgs[0]?.id ?? 'demo-org';
      if (orgs[0]) {
        await this.organizationAccess.verifyAccess(organizationId, userId);
      }
      return this.demoData.buildPersonJourney(personId, organizationId);
    }

    const person = await this.personRepository.findById(personId);
    if (!person) throw new NotFoundException('Kişi bulunamadı');
    await this.organizationAccess.verifyAccess(person.organizationId, userId);

    const [timelineEntries, quotes, identities] = await Promise.all([
      this.timelineRepository.listByPerson(personId),
      this.quoteRepository.listByOrganization(person.organizationId).then((all) =>
        all.filter((q) => q.personId === personId),
      ),
      this.identityLinkRepository.findAllForPerson(personId),
    ]);

    let entries = timelineEntries;
    let readModel: 'timeline' | 'touchpoint' = 'timeline';
    let timeline: Array<{
      id: string;
      type: 'timeline' | 'touchpoint';
      kind: TimelineEntryKind;
      source: (typeof timelineEntries)[number]['source'];
      eventType: (typeof timelineEntries)[number]['eventType'];
      title: string;
      description: string | null;
      occurredAt: Date;
      metadata: unknown;
      quote: (typeof timelineEntries)[number]['quote'];
      payment: (typeof timelineEntries)[number]['payment'];
    }> = [];

    if (!entries.length) {
      readModel = 'touchpoint';
      const touchpoints = await this.touchpointRepository.listByPerson(personId);
      timeline = touchpoints.map((tp) => ({
        id: tp.id,
        type: readModel,
        kind: tp.paymentId
          ? TimelineEntryKind.PAYMENT
          : tp.quoteId
            ? TimelineEntryKind.QUOTE
            : TimelineEntryKind.MARKETING,
        source: tp.source,
        eventType: tp.eventType,
        title: tp.title,
        description: tp.description,
        occurredAt: tp.occurredAt,
        metadata: tp.metadata,
        quote: tp.quote,
        payment: tp.payment,
      }));
    } else {
      timeline = this.dedupeTimelineEntries(
        entries.map((entry) => ({
          id: entry.id,
          type: readModel,
          kind: entry.kind,
          source: entry.source,
          eventType: entry.eventType,
          title: entry.title,
          description: entry.description,
          occurredAt: entry.occurredAt,
          metadata: entry.metadata,
          quote: entry.quote,
          payment: entry.payment,
          quoteId: entry.quoteId,
          paymentId: entry.paymentId,
        })),
      );
    }

    const payload = {
      person,
      timelineReadModel: readModel,
      canonicalAttribution: person.firstTouchAt
        ? {
            firstTouchAt: person.firstTouchAt,
            firstTouchSource: person.firstTouchSource,
            firstUtmSource: person.firstUtmSource,
            firstUtmMedium: person.firstUtmMedium,
            firstUtmCampaign: person.firstUtmCampaign,
            firstGclid: person.firstGclid,
            firstLandingUrl: person.firstLandingUrl,
            gaClientId: person.gaClientId,
            lastGaSessionId: person.lastGaSessionId,
            attributionSyncedAt: person.attributionSyncedAt,
          }
        : null,
      identities,
      quotes,
      timeline,
      stats: {
        touchpointCount: timeline.length,
        quoteCount: quotes.length,
        approvedQuotes: quotes.filter((q) => q.status === QuoteStatus.APPROVED).length,
        totalQuoteAmount: person.totalQuoteAmount,
        totalApprovedAmount: person.totalApprovedAmount,
        totalPaidAmount: person.totalPaidAmount,
      },
    };

    return this.demoData.isEnabled() ? this.demoData.enrichPersonJourney(payload) : payload;
  }

  private dedupeTimelineEntries<
    T extends {
      id: string;
      kind: TimelineEntryKind;
      eventType: string;
      quoteId?: string | null;
      paymentId?: string | null;
    },
  >(entries: T[]): T[] {
    const seen = new Set<string>();

    return entries.filter((entry) => {
      if (entry.kind === TimelineEntryKind.QUOTE && entry.quoteId) {
        const key = `quote:${entry.quoteId}:${entry.eventType}`;
        if (seen.has(key)) return false;
        seen.add(key);
      }
      if (entry.kind === TimelineEntryKind.PAYMENT && entry.paymentId) {
        const key = `payment:${entry.paymentId}:${entry.eventType}`;
        if (seen.has(key)) return false;
        seen.add(key);
      }
      return true;
    });
  }
}
