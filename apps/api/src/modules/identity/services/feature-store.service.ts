import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class FeatureStoreService {
  constructor(private readonly prisma: PrismaService) {}

  async refreshPerson(organizationId: string, personId: string) {
    const person = await this.prisma.person.findFirst({
      where: { id: personId, organizationId },
      include: { visitors: { include: { sessions: true } } },
    });
    if (!person) return null;
    const sessions = person.visitors.flatMap((visitor) => visitor.sessions);
    const duration = sessions
      .filter((session) => session.endedAt)
      .map((session) => (session.endedAt!.getTime() - session.startedAt.getTime()) / 1000);
    const [quoteCount, paymentCount, campaigns, devices] = await Promise.all([
      this.prisma.quote.count({ where: { organizationId, personId } }),
      this.prisma.payment.count({ where: { organizationId, personId, status: 'COMPLETED' } }),
      this.prisma.marketingEvent.count({
        where: { organizationId, personId, utmCampaign: { not: null } },
      }),
      this.prisma.session.count({
        where: { organizationId, visitor: { personId }, device: { not: null } },
      }),
    ]);
    const firstVisit = person.visitors.map((visitor) => visitor.firstSeenAt).sort((a, b) => a.getTime() - b.getTime())[0];
    return this.prisma.featureVector.upsert({
      where: { organizationId_personId: { organizationId, personId } },
      create: {
        organizationId,
        personId,
        visitCount: person.visitors.length,
        sessionCount: sessions.length,
        quoteCount,
        paymentCount,
        averageSessionDuration: duration.length ? duration.reduce((sum, item) => sum + item, 0) / duration.length : 0,
        daysSinceFirstVisit: firstVisit ? Math.floor((Date.now() - firstVisit.getTime()) / 86400000) : 0,
        campaignCount: campaigns,
        deviceCount: devices,
      },
      update: {
        visitCount: person.visitors.length,
        sessionCount: sessions.length,
        quoteCount,
        paymentCount,
        averageSessionDuration: duration.length ? duration.reduce((sum, item) => sum + item, 0) / duration.length : 0,
        daysSinceFirstVisit: firstVisit ? Math.floor((Date.now() - firstVisit.getTime()) / 86400000) : 0,
        campaignCount: campaigns,
        deviceCount: devices,
        calculatedAt: new Date(),
      },
    });
  }
}
