import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { IsString, MinLength } from 'class-validator';
import { MetricaService } from './metrica.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class ConnectMetricaDto {
  @IsString()
  @MinLength(1)
  counterId!: string;

  @IsString()
  @MinLength(1)
  oauthToken!: string;

  @IsString()
  @MinLength(1)
  counterName!: string;
}

@Controller('metrica')
export class MetricaController {
  constructor(private readonly metricaService: MetricaService) {}

  @Get('setup/:organizationId')
  getEnvSetup(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metricaService.getEnvSetup(organizationId, user.id);
  }

  @Get('counters/:organizationId')
  listCounters(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metricaService.listCounters(organizationId, user.id);
  }

  @Post('connect-env/:organizationId')
  connectFromEnv(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metricaService.connectFromEnv(organizationId, user.id);
  }

  @Post('connect/:organizationId')
  connectCounter(
    @Param('organizationId') organizationId: string,
    @Body() dto: ConnectMetricaDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metricaService.connectCounter(
      organizationId,
      dto.counterId,
      dto.oauthToken,
      dto.counterName,
      user.id,
    );
  }

  @Post('sync/:connectedAccountId')
  syncAccount(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metricaService.syncAccount(connectedAccountId, user.id);
  }

  @Get('metrics/:connectedAccountId')
  getMetrics(
    @Param('connectedAccountId') connectedAccountId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.metricaService.getMetrics(connectedAccountId, user.id);
  }
}
