import { Injectable, ForbiddenException } from '@nestjs/common';
import { OrganizationRepository } from '@/modules/organizations/repositories/organization.repository';

@Injectable()
export class OrganizationAccessService {
  constructor(private readonly organizationRepository: OrganizationRepository) {}

  async verifyAccess(organizationId: string, userId: string): Promise<void> {
    if (userId === 'system') return;
    const orgs = await this.organizationRepository.findByUserId(userId);
    if (!orgs.some((org) => org.id === organizationId)) {
      throw new ForbiddenException('Access denied to this organization');
    }
  }
}
