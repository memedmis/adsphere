import { Injectable } from '@nestjs/common';
import { OrganizationRepository } from './repositories/organization.repository';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly organizationRepository: OrganizationRepository,
    private readonly demoData: DemoDataService,
  ) {}

  async getUserOrganizations(userId: string) {
    const orgs = await this.organizationRepository.findByUserId(userId);
    if (!this.demoData.isEnabled()) return orgs;
    return this.demoData.enrichOrganizations(orgs);
  }
}
