import { Injectable } from '@nestjs/common';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { TimelineRepository } from './repositories/timeline.repository';
import { TouchpointRepository } from './repositories/touchpoint.repository';

@Injectable()
export class TimelineService {
  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly prisma: PrismaService,
    private readonly timelineRepository: TimelineRepository,
    private readonly touchpointRepository: TouchpointRepository,
  ) {}

  async backfillOrganization(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);

    const dedupeResult = await this.touchpointRepository.dedupeConversionTouchpoints(organizationId);

    const persons = await this.prisma.person.findMany({
      where: { organizationId },
      select: { id: true, primaryPhone: true, primaryEmail: true },
    });

    let orphansLinked = 0;
    for (const person of persons) {
      const result = await this.touchpointRepository.linkOrphanMarketingEvents(
        organizationId,
        person.id,
        person.primaryPhone,
        person.primaryEmail,
      );
      orphansLinked += result.linked;
    }

    const backfillResult = await this.timelineRepository.backfillOrganization(organizationId);

    return {
      ...backfillResult,
      duplicatesRemoved: dedupeResult.removed,
      orphanEventsLinked: orphansLinked,
    };
  }
}
