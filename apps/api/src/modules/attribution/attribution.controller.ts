import { Controller, Get, Param, Query } from '@nestjs/common';
import { AttributionModel } from '@prisma/client';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { AttributionService } from './attribution.service';

@Controller('attribution')
export class AttributionController {
  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly attribution: AttributionService,
  ) {}

  @Get('models')
  getModels() {
    return Object.values(AttributionModel);
  }

  @Get('snapshots/:organizationId')
  async getSnapshots(
    @Param('organizationId') organizationId: string,
    @Query('model') model: AttributionModel | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.attribution.getSnapshots(organizationId, model);
  }
}
