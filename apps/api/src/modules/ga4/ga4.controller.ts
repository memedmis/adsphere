import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { Ga4Service } from './ga4.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { IsString, MinLength } from 'class-validator';

class ConnectGa4Dto {
  @IsString()
  @MinLength(1)
  propertyId!: string;

  @IsString()
  @MinLength(1)
  displayName!: string;
}

@Controller('ga4')
export class Ga4Controller {
  constructor(private readonly ga4Service: Ga4Service) {}

  @Get('properties/:organizationId')
  listProperties(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.ga4Service.listProperties(organizationId, user.id);
  }

  @Post('connect/:organizationId')
  connectProperty(
    @Param('organizationId') organizationId: string,
    @Body() dto: ConnectGa4Dto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.ga4Service.connectProperty(
      organizationId,
      dto.propertyId,
      dto.displayName,
      user.id,
    );
  }

  @Post('sync/:connectedAccountId')
  syncAccount(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.ga4Service.syncAccount(connectedAccountId, user.id);
  }

  @Get('metrics/:connectedAccountId')
  getMetrics(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.ga4Service.getMetrics(connectedAccountId, user.id);
  }

  @Get('traffic/:connectedAccountId')
  getTraffic(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.ga4Service.getTrafficSources(connectedAccountId, user.id);
  }
}
