import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { IsString, MinLength } from 'class-validator';
import { MetaAdsService } from './meta-ads.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class ConnectMetaDto {
  @IsString()
  @MinLength(1)
  adAccountId!: string;

  @IsString()
  @MinLength(1)
  accessToken!: string;
}

@Controller('meta-ads')
export class MetaAdsController {
  constructor(private readonly metaAdsService: MetaAdsService) {}

  @Post('connect/:organizationId')
  connectAccount(
    @Param('organizationId') organizationId: string,
    @Body() dto: ConnectMetaDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metaAdsService.connectAccount(
      organizationId,
      dto.adAccountId,
      dto.accessToken,
      user.id,
    );
  }

  @Post('sync/:connectedAccountId')
  syncAccount(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metaAdsService.syncAccount(connectedAccountId, user.id);
  }

  @Get('campaigns/:connectedAccountId')
  getCampaigns(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metaAdsService.getCampaigns(connectedAccountId, user.id);
  }

  @Get('summary/:connectedAccountId')
  getSummary(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metaAdsService.getSummary(connectedAccountId, user.id);
  }
}
