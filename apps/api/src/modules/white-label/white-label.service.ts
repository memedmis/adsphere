import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

@Injectable()
export class WhiteLabelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async getBranding(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const branding = await this.prisma.organizationBranding.findUnique({
      where: { organizationId },
    });
    return (
      branding || {
        organizationId,
        logoUrl: null,
        faviconUrl: null,
        primaryColor: '#18181b',
        loginTitle: null,
        loginSubtitle: null,
      }
    );
  }

  async updateBranding(
    organizationId: string,
    userId: string,
    data: {
      logoUrl?: string;
      faviconUrl?: string;
      primaryColor?: string;
      loginTitle?: string;
      loginSubtitle?: string;
    },
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.organizationBranding.upsert({
      where: { organizationId },
      create: { organizationId, ...data },
      update: data,
    });
  }

  async getPublicBranding(organizationId: string) {
    const branding = await this.prisma.organizationBranding.findUnique({
      where: { organizationId },
    });
    if (!branding) throw new NotFoundException('Branding not found');
    return branding;
  }
}
