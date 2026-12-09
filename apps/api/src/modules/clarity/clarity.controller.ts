import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { IsString, MinLength } from 'class-validator';
import { ClarityService } from './clarity.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class ConnectClarityDto {
  @IsString()
  @MinLength(1)
  projectId!: string;

  @IsString()
  @MinLength(1)
  apiToken!: string;

  @IsString()
  @MinLength(1)
  projectName!: string;
}

@Controller('clarity')
export class ClarityController {
  constructor(private readonly clarityService: ClarityService) {}

  @Get('setup/:organizationId')
  getEnvSetup(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.clarityService.getEnvSetup(organizationId, user.id);
  }

  @Post('connect-env/:organizationId')
  connectFromEnv(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.clarityService.connectFromEnv(organizationId, user.id);
  }

  @Post('connect/:organizationId')
  connectProject(
    @Param('organizationId') organizationId: string,
    @Body() dto: ConnectClarityDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.clarityService.connectProject(
      organizationId,
      dto.projectId,
      dto.apiToken,
      dto.projectName,
      user.id,
    );
  }

  @Post('sync/:connectedAccountId')
  syncAccount(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.clarityService.syncAccount(connectedAccountId, user.id);
  }

  @Get('metrics/:connectedAccountId')
  getMetrics(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.clarityService.getMetrics(connectedAccountId, user.id);
  }
}
