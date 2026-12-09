import { Injectable } from '@nestjs/common';
import { EventSource, MarketingEventType } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { LeadMatchingService } from '@/modules/identity/services/lead-matching.service';
import { normalizePhone } from '@/modules/identity/utils/identity-normalizer.util';
import { TouchpointRepository } from '@/modules/events/repositories/touchpoint.repository';
import { MarketingEventRepository } from '@/modules/events/repositories/marketing-event.repository';
import { CanonicalPersonService } from '@/modules/identity/services/canonical-person.service';
import { IngestCallDto } from './dto/ingest-call.dto';

@Injectable()
export class CallsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly leadMatching: LeadMatchingService,
    private readonly touchpointRepository: TouchpointRepository,
    private readonly marketingEventRepository: MarketingEventRepository,
    private readonly canonicalPersonService: CanonicalPersonService,
  ) {}

  async ingest(organizationId: string, dto: IngestCallDto, userId?: string) {
    if (userId) {
      await this.organizationAccess.verifyAccess(organizationId, userId);
    }

    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();
    const phone = normalizePhone(dto.phone) || dto.phone.trim();
    const callerPhone = dto.callerPhone ? normalizePhone(dto.callerPhone) : undefined;

    const { person, confidence } = await this.leadMatching.resolvePerson({
      organizationId,
      phone: callerPhone || phone,
      displayName: dto.displayName,
      source: EventSource.PHONE,
      occurredAt,
    });

    const callLog = await this.prisma.callLog.create({
      data: {
        organizationId,
        personId: person.id,
        externalCallId: dto.externalCallId,
        phone,
        callerPhone,
        direction: dto.direction ?? 'inbound',
        durationSec: dto.durationSec ?? 0,
        answered: dto.answered ?? false,
        utmSource: dto.utmSource,
        utmMedium: dto.utmMedium,
        utmCampaign: dto.utmCampaign,
        landingUrl: dto.landingUrl,
        trackingNumber: dto.trackingNumber,
        occurredAt,
        rawPayload: dto as object,
      },
    });

    const event = await this.marketingEventRepository.create({
      organizationId,
      personId: person.id,
      source: EventSource.PHONE,
      eventType: MarketingEventType.LEAD_CREATED,
      occurredAt,
      phone: callerPhone || phone,
      utmSource: dto.utmSource,
      utmMedium: dto.utmMedium,
      utmCampaign: dto.utmCampaign,
      landingUrl: dto.landingUrl,
      payload: { callLogId: callLog.id, durationSec: dto.durationSec, answered: dto.answered },
      matchConfidence: confidence,
    });

    const title = dto.answered ? 'Telefon görüşmesi' : 'Cevapsız arama';
    const touchpoint = await this.touchpointRepository.create({
      organizationId,
      personId: person.id,
      marketingEventId: event.id,
      source: EventSource.PHONE,
      eventType: MarketingEventType.LEAD_CREATED,
      title: `${title} — ${callerPhone || phone}`,
      description: [
        dto.trackingNumber ? `Takip no: ${dto.trackingNumber}` : undefined,
        dto.durationSec ? `${dto.durationSec} sn` : undefined,
        dto.utmCampaign ? `Kampanya: ${dto.utmCampaign}` : undefined,
      ]
        .filter(Boolean)
        .join(' · '),
      occurredAt,
      metadata: { callLogId: callLog.id, answered: dto.answered },
    });

    await this.canonicalPersonService.applyFromTouch(
      person.id,
      this.canonicalPersonService.snapshotFromMarketingEvent(event),
    );

    return {
      callLogId: callLog.id,
      personId: person.id,
      eventId: event.id,
      touchpointId: touchpoint.id,
      matchConfidence: confidence,
    };
  }

  async listRecent(organizationId: string, userId: string, limit = 50) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.callLog.findMany({
      where: { organizationId },
      orderBy: { occurredAt: 'desc' },
      take: limit,
      include: {
        person: { select: { id: true, displayName: true, primaryPhone: true } },
      },
    });
  }

  async getStats(organizationId: string, userId: string, days = 30) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const since = new Date();
    since.setDate(since.getDate() - days);

    const calls = await this.prisma.callLog.findMany({
      where: { organizationId, occurredAt: { gte: since } },
    });

    const answered = calls.filter((c) => c.answered).length;
    const totalDuration = calls.reduce((sum, c) => sum + c.durationSec, 0);

    return {
      totalCalls: calls.length,
      answeredCalls: answered,
      missedCalls: calls.length - answered,
      answerRate: calls.length > 0 ? answered / calls.length : 0,
      avgDurationSec: answered > 0 ? Math.round(totalDuration / answered) : 0,
    };
  }
}
