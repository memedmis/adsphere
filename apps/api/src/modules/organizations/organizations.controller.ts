import { Controller, Get } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get()
  async getMyOrganizations(@CurrentUser() user: RequestUser) {
    return this.organizationsService.getUserOrganizations(user.id);
  }
}
