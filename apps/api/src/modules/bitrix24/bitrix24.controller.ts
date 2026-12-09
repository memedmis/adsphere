import { Controller, Get, Param, Post } from '@nestjs/common';
import { Bitrix24Service } from './bitrix24.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('bitrix24')
export class Bitrix24Controller {
  constructor(private readonly bitrix24Service: Bitrix24Service) {}

  @Get('setup/:organizationId')
  getSetup(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    void organizationId;
    void user;
    return this.bitrix24Service.getSetupInfo();
  }

  @Post('sync-contacts/:organizationId')
  syncContacts(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.bitrix24Service.syncContacts(organizationId, user.id);
  }
}
