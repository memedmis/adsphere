import { Injectable } from '@nestjs/common';
import {
  EventSource,
  MatchConfidenceBand,
  MatchDecisionOutcome,
  MatchEntityType,
  MatchSignalKind,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { PersistMatchDecisionInput } from '../types/match.types';

@Injectable()
export class MatchDecisionRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: PersistMatchDecisionInput) {
    return this.prisma.matchDecision.create({
      data: {
        organizationId: data.organizationId,
        personId: data.personId ?? null,
        entityType: data.entityType,
        entityId: data.entityId ?? null,
        outcome: data.outcome,
        score: data.score,
        confidenceBand: data.confidenceBand,
        primarySignal: data.primarySignal ?? null,
        evidence: data.evidence as unknown as Prisma.InputJsonValue,
        candidates: data.candidates
          ? (data.candidates as unknown as Prisma.InputJsonValue)
          : undefined,
        source: data.source,
        occurredAt: data.occurredAt,
        aiSummary: data.aiSummary,
      },
    });
  }

  findByEntity(organizationId: string, entityType: MatchEntityType, entityId: string) {
    return this.prisma.matchDecision.findFirst({
      where: { organizationId, entityType, entityId },
      orderBy: { createdAt: 'desc' },
    });
  }

  listByPerson(personId: string, limit = 20) {
    return this.prisma.matchDecision.findMany({
      where: { personId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  listByOrganization(
    organizationId: string,
    options?: { outcome?: MatchDecisionOutcome; limit?: number; offset?: number },
  ) {
    return this.prisma.matchDecision.findMany({
      where: {
        organizationId,
        ...(options?.outcome ? { outcome: options.outcome } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 50,
      skip: options?.offset ?? 0,
      include: {
        person: {
          select: {
            id: true,
            displayName: true,
            primaryPhone: true,
            primaryEmail: true,
          },
        },
      },
    });
  }

  async getOrganizationStats(organizationId: string) {
    const [
      totalMatched,
      pendingReview,
      unmatched,
      newPersons,
      avgScore,
      whatsappUnmatched,
      orphanQuotes,
      orphanPayments,
    ] = await Promise.all([
      this.prisma.matchDecision.count({
        where: { organizationId, outcome: MatchDecisionOutcome.MATCHED },
      }),
      this.prisma.matchDecision.count({
        where: { organizationId, outcome: MatchDecisionOutcome.PENDING_REVIEW },
      }),
      this.prisma.matchDecision.count({
        where: { organizationId, outcome: MatchDecisionOutcome.UNMATCHED },
      }),
      this.prisma.matchDecision.count({
        where: { organizationId, outcome: MatchDecisionOutcome.NEW_PERSON },
      }),
      this.prisma.matchDecision.aggregate({
        where: { organizationId, score: { gt: 0 } },
        _avg: { score: true },
      }),
      this.prisma.whatsAppConversation.count({
        where: { organizationId, personId: null },
      }),
      this.prisma.quote.count({ where: { organizationId, personId: null } }),
      this.prisma.payment.count({ where: { organizationId, personId: null } }),
    ]);

    const matchedPersons = await this.prisma.matchDecision.groupBy({
      by: ['personId'],
      where: { organizationId, outcome: MatchDecisionOutcome.MATCHED, personId: { not: null } },
    });

    return {
      totalMatchedPersons: matchedPersons.length,
      totalMatchedDecisions: totalMatched,
      pendingReview,
      unmatched,
      newPersons,
      averageConfidenceScore: Math.round(avgScore._avg.score ?? 0),
      unmatchedWhatsapp: whatsappUnmatched,
      unmatchedQuotes: orphanQuotes,
      unmatchedPayments: orphanPayments,
      unmatchedLeads: orphanQuotes + orphanPayments,
    };
  }

  async getTopAttributionSources(organizationId: string, limit = 5) {
    const persons = await this.prisma.person.findMany({
      where: {
        organizationId,
        firstTouchSource: { not: null },
        totalPaidAmount: { gt: 0 },
      },
      select: {
        firstTouchSource: true,
        firstUtmCampaign: true,
        firstLandingUrl: true,
        totalPaidAmount: true,
      },
    });

    const bySource = new Map<string, { count: number; revenue: number }>();
    const byCampaign = new Map<string, { count: number; revenue: number }>();
    const byLanding = new Map<string, { count: number; revenue: number }>();

    for (const p of persons) {
      const source = p.firstTouchSource ?? 'UNKNOWN';
      const src = bySource.get(source) ?? { count: 0, revenue: 0 };
      src.count += 1;
      src.revenue += p.totalPaidAmount;
      bySource.set(source, src);

      if (p.firstUtmCampaign) {
        const camp = byCampaign.get(p.firstUtmCampaign) ?? { count: 0, revenue: 0 };
        camp.count += 1;
        camp.revenue += p.totalPaidAmount;
        byCampaign.set(p.firstUtmCampaign, camp);
      }

      if (p.firstLandingUrl) {
        let path = p.firstLandingUrl;
        try {
          path = new URL(p.firstLandingUrl).pathname;
        } catch {
          /* keep */
        }
        const land = byLanding.get(path) ?? { count: 0, revenue: 0 };
        land.count += 1;
        land.revenue += p.totalPaidAmount;
        byLanding.set(path, land);
      }
    }

    const sortTop = (map: Map<string, { count: number; revenue: number }>) =>
      [...map.entries()]
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, limit);

    return {
      topSources: sortTop(bySource),
      topCampaigns: sortTop(byCampaign),
      topLandingPages: sortTop(byLanding),
    };
  }
}
