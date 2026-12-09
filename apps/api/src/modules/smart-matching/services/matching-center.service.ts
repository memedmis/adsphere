import { Injectable } from '@nestjs/common';
import { MatchConfidence, MatchDecisionOutcome } from '@prisma/client';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';
import { isDemoPersonId } from '@/infrastructure/demo/demo-data.constants';
import { JourneyService } from '@/modules/journey/journey.service';
import { MatchDecisionRepository } from '../repositories/match-decision.repository';
import { WhatsAppConversationRepository } from '../repositories/whatsapp-conversation.repository';
import { SmartMatchingService } from './smart-matching.service';
import {
  CONFIDENCE_BAND_LABELS,
  MatchEvidenceItem,
  OUTCOME_LABELS,
} from '../types/match.types';

@Injectable()
export class MatchingCenterService {
  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly demoData: DemoDataService,
    private readonly matchDecisionRepository: MatchDecisionRepository,
    private readonly whatsappRepository: WhatsAppConversationRepository,
    private readonly smartMatchingService: SmartMatchingService,
    private readonly journeyService: JourneyService,
  ) {}

  async getOverview(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    if (this.demoData.isEnabled()) {
      return this.demoData.getMatchingCenterOverview();
    }

    const [stats, attribution, pending, unmatchedWhatsapp] = await Promise.all([
      this.matchDecisionRepository.getOrganizationStats(organizationId),
      this.matchDecisionRepository.getTopAttributionSources(organizationId),
      this.matchDecisionRepository.listByOrganization(organizationId, {
        outcome: MatchDecisionOutcome.PENDING_REVIEW,
        limit: 10,
      }),
      this.whatsappRepository.listUnmatched(organizationId, 10),
    ]);

    return {
      stats,
      attribution,
      pendingReviews: pending.map((d) => this.formatDecisionSummary(d)),
      unmatchedWhatsapp,
    };
  }

  async getPersonMatchDetail(personId: string, userId: string) {
    if (this.demoData.isEnabled() && isDemoPersonId(personId)) {
      return this.demoData.getPersonMatchDetail(personId);
    }

    const journey = await this.journeyService.getPersonJourney(personId, userId);
    const decisions = await this.matchDecisionRepository.listByPerson(personId, 10);
    const whatsapp = await this.whatsappRepository.listByPerson(personId);
    const latest = decisions[0];

    const evidence = (latest?.evidence as MatchEvidenceItem[] | null) ?? [];

    return {
      person: journey.person,
      timeline: journey.timeline,
      canonicalAttribution: journey.canonicalAttribution,
      matchConfidence: latest
        ? {
            score: latest.score,
            band: latest.confidenceBand,
            bandLabel: CONFIDENCE_BAND_LABELS[latest.confidenceBand],
            outcome: latest.outcome,
            outcomeLabel: OUTCOME_LABELS[latest.outcome],
            aiSummary: latest.aiSummary ?? this.smartMatchingService.buildAiSummary(
              {
                outcome: latest.outcome,
                score: latest.score,
                confidenceBand: latest.confidenceBand,
                evidence,
                candidates: [],
                legacyConfidence: MatchConfidence.MEDIUM,
                requiresReview: latest.outcome === MatchDecisionOutcome.PENDING_REVIEW,
              },
              {},
            ),
          }
        : null,
      evidence: evidence.map((e) => ({
        ...e,
        status: e.matched ? 'matched' : 'not_matched',
        statusLabel: e.matched ? '✓ Eşleşti' : '✗ Eşleşmedi',
      })),
      evidenceMatched: evidence.filter((e) => e.matched),
      decisions: decisions.map((d) => this.formatDecisionSummary(d)),
      whatsappConversations: whatsapp,
      attribution: {
        googleCampaign: (journey.canonicalAttribution as { firstUtmCampaign?: string } | null | undefined)
          ?.firstUtmCampaign,
        metaCampaign: null,
        landingPage: (journey.canonicalAttribution as { firstLandingUrl?: string } | null | undefined)
          ?.firstLandingUrl,
        firstVisit: (journey.canonicalAttribution as { firstTouchAt?: string } | null | undefined)
          ?.firstTouchAt,
        gclid: (journey.canonicalAttribution as { firstGclid?: string } | null | undefined)?.firstGclid,
      },
    };
  }

  private formatDecisionSummary(decision: {
    id: string;
    score: number;
    confidenceBand: string;
    outcome: MatchDecisionOutcome;
    entityType: string;
    createdAt: Date;
    aiSummary?: string | null;
    person?: {
      id: string;
      displayName: string | null;
      primaryPhone: string | null;
    } | null;
  }) {
    return {
      id: decision.id,
      score: decision.score,
      confidenceBand: decision.confidenceBand,
      confidenceBandLabel: CONFIDENCE_BAND_LABELS[decision.confidenceBand as keyof typeof CONFIDENCE_BAND_LABELS],
      outcome: decision.outcome,
      outcomeLabel: OUTCOME_LABELS[decision.outcome],
      entityType: decision.entityType,
      createdAt: decision.createdAt,
      aiSummary: decision.aiSummary,
      person: decision.person,
    };
  }
}
