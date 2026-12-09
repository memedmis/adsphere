import { Controller, Get, Post, Param, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { GoogleAdsService } from './google-ads.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('google-ads')
export class GoogleAdsController {
  constructor(private readonly googleAdsService: GoogleAdsService) {}

  @Get('accounts/:organizationId')
  getConnectedAccounts(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.googleAdsService.getConnectedAccounts(organizationId, user.id);
  }

  @Get('customers/:organizationId')
  listCustomers(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.googleAdsService.listAccessibleCustomers(organizationId, user.id);
  }

  @Post('connect/:organizationId/:customerId')
  connectAccount(
    @Param('organizationId') organizationId: string,
    @Param('customerId') customerId: string,
    @CurrentUser() user: RequestUser,
    @Req() req: Request,
  ) {
    return this.googleAdsService.connectAccount(organizationId, customerId, user.id, req.ip);
  }

  @Post('sync/:connectedAccountId')
  syncAccount(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.googleAdsService.syncAccount(connectedAccountId, user.id);
  }

  @Get('campaigns/:connectedAccountId')
  getCampaigns(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.googleAdsService.getCampaigns(
      connectedAccountId,
      user.id,
      page ? parseInt(page, 10) : 1,
      pageSize ? parseInt(pageSize, 10) : 25,
      status,
      search,
    );
  }

  @Get('dashboard/:connectedAccountId')
  getDashboard(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.googleAdsService.getDashboard(connectedAccountId, user.id);
  }
}
