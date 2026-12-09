import { Injectable } from '@nestjs/common';
import { EventSource, MarketingEventType, MatchEntityType } from '@prisma/client';
import { normalizeClickId, normalizeCrmId, normalizePhone, normalizeSessionId } from '@/modules/identity/utils/identity-normalizer.util';
import { LeadMatchingService } from '@/modules/identity/services/lead-matching.service';
import { TouchpointRepository } from '@/modules/events/repositories/touchpoint.repository';
import { CanonicalPersonService } from '@/modules/identity/services/canonical-person.service';
import { WhatsAppConversationRepository } from '../repositories/whatsapp-conversation.repository';
import { SmartMatchingService } from './smart-matching.service';
import { IngestWhatsAppDto } from '../dto/ingest-whatsapp.dto';

@Injectable()
export class WhatsAppMatchingService {
  constructor(
    private readonly smartMatchingService: SmartMatchingService,
    private readonly leadMatching: LeadMatchingService,
    private readonly whatsappRepository: WhatsAppConversationRepository,
    private readonly touchpointRepository: TouchpointRepository,
    private readonly canonicalPersonService: CanonicalPersonService,
  ) {}

  async ingestConversation(organizationId: string, dto: IngestWhatsAppDto) {
    const phone = normalizePhone(dto.phone);
    if (!phone) throw new Error('Geçerli telefon numarası gerekli');

    const firstMessageAt = dto.firstMessageAt ? new Date(dto.firstMessageAt) : new Date();
    const clickEvent = await this.whatsappRepository.findRecentClick(
      organizationId,
      firstMessageAt,
      {
        phone,
        sessionId: dto.sessionId,
        gclid: dto.gclid,
      },
    );

    const resolution = await this.smartMatchingService.resolve({
      organizationId,
      entityType: MatchEntityType.WHATSAPP,
      source: EventSource.WHATSAPP,
      occurredAt: firstMessageAt,
      displayName: dto.displayName,
      signals: {
        phone,
        displayName: dto.displayName,
        messageAt: firstMessageAt,
        whatsappClickAt: clickEvent?.occurredAt,
        gclid: clickEvent?.gclid ?? dto.gclid,
        fbclid: clickEvent?.fbclid ?? dto.fbclid,
        sessionId: clickEvent?.sessionId ?? dto.sessionId,
        visitorId: clickEvent?.visitorId ?? dto.visitorId,
        utmCampaign: clickEvent?.utmCampaign ?? dto.utmCampaign,
        landingUrl: clickEvent?.landingUrl ?? dto.landingUrl,
      },
    });

    await this.leadMatching.attachIdentifiers(
      resolution.person.id,
      organizationId,
      {
        phone,
        crmId: normalizeCrmId(dto.crmId),
        gclid: normalizeClickId(clickEvent?.gclid ?? dto.gclid),
        fbclid: normalizeClickId(clickEvent?.fbclid ?? dto.fbclid),
        sessionId: normalizeSessionId(clickEvent?.sessionId ?? dto.sessionId),
        visitorId: normalizeSessionId(clickEvent?.visitorId ?? dto.visitorId),
      },
      EventSource.WHATSAPP,
    );

    const conversation = await this.whatsappRepository.upsert({
      organizationId,
      personId: resolution.person.id,
      phone,
      displayName: dto.displayName,
      conversationId: dto.conversationId,
      chatId: dto.chatId,
      firstMessageAt,
      lastMessageAt: dto.lastMessageAt ? new Date(dto.lastMessageAt) : firstMessageAt,
      tags: dto.tags,
      agentName: dto.agentName,
      marketingEventId: clickEvent?.id,
      matchDecisionId: resolution.decisionId,
      matchScore: resolution.evaluation.score,
      payload: dto.payload,
    });

    if (clickEvent) {
      await this.canonicalPersonService.applyFromTouch(
        resolution.person.id,
        this.canonicalPersonService.snapshotFromMarketingEvent(clickEvent),
      );
    }

    await this.touchpointRepository.create({
      organizationId,
      personId: resolution.person.id,
      source: EventSource.WHATSAPP,
      eventType: MarketingEventType.LEAD_CREATED,
      title: 'WhatsApp mesajı',
      description: dto.displayName ? `${dto.displayName} · ${phone}` : phone,
      occurredAt: firstMessageAt,
      metadata: {
        conversationId: conversation.id,
        matchScore: resolution.evaluation.score,
        matchConfidence: resolution.evaluation.confidenceBand,
        whatsappClickEventId: clickEvent?.id,
      },
    });

    return {
      conversationId: conversation.id,
      personId: resolution.person.id,
      matchScore: resolution.evaluation.score,
      confidenceBand: resolution.evaluation.confidenceBand,
      outcome: resolution.evaluation.outcome,
      evidence: resolution.evaluation.evidence.filter((e) => e.matched),
      aiSummary: resolution.evaluation
        ? this.smartMatchingService.buildAiSummary(resolution.evaluation, { phone })
        : undefined,
      linkedWhatsappClick: Boolean(clickEvent),
    };
  }
}
