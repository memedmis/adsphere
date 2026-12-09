import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class IdentityConsentService {
  constructor(private readonly prisma: PrismaService) {}

  record(
    organizationId: string,
    input: {
      personId?: string;
      visitorId?: string;
      analyticsStorage?: boolean;
      adStorage?: boolean;
      adUserData?: boolean;
      adPersonalization?: boolean;
      consentVersion: string;
      legalBasis?: string;
      region?: string;
      source?: string;
    },
  ) {
    return this.prisma.consent.create({
      data: { organizationId, ...input, consentTime: new Date() },
    });
  }
}
