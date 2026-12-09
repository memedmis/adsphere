import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { SearchConsoleService } from './search-console.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('search-console')
export class SearchConsoleController {
  constructor(private readonly searchConsoleService: SearchConsoleService) {}

  @Get('sites/:organizationId')
  listSites(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.searchConsoleService.listSites(organizationId, user.id);
  }

  @Post('connect/:organizationId')
  connectSite(
    @Param('organizationId') organizationId: string,
    @Query('siteUrl') siteUrl: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.searchConsoleService.connectSite(organizationId, siteUrl, user.id);
  }

  @Post('sync/:connectedAccountId')
  syncAccount(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.searchConsoleService.syncAccount(connectedAccountId, user.id);
  }

  @Get('queries/:connectedAccountId')
  getQueries(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
    @Query('page') page?: string,
  ) {
    return this.searchConsoleService.getQueries(
      connectedAccountId,
      user.id,
      page ? parseInt(page, 10) : 1,
    );
  }

  @Get('summary/:connectedAccountId')
  getSummary(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.searchConsoleService.getSummary(connectedAccountId, user.id);
  }
}
