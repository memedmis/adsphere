import { Controller, Get, Post, Delete, Patch, Param, Body } from '@nestjs/common';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { AlertType } from '@prisma/client';
import { AlertsService } from './alerts.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class CreateAlertRuleDto {
  @IsEnum(AlertType)
  type!: AlertType;

  @IsNumber()
  threshold!: number;

  @IsOptional()
  @IsString()
  connectedAccountId?: string;
}

@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get('rules/:organizationId')
  listRules(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.alertsService.listRules(organizationId, user.id);
  }

  @Post('rules/:organizationId')
  createRule(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateAlertRuleDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.alertsService.createRule(organizationId, user.id, dto);
  }

  @Patch('rules/:ruleId/toggle')
  toggleRule(@Param('ruleId') ruleId: string, @CurrentUser() user: RequestUser) {
    return this.alertsService.toggleRule(ruleId, user.id);
  }

  @Delete('rules/:ruleId')
  deleteRule(@Param('ruleId') ruleId: string, @CurrentUser() user: RequestUser) {
    return this.alertsService.deleteRule(ruleId, user.id);
  }

  @Get('events/:organizationId')
  listEvents(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.alertsService.listEvents(organizationId, user.id);
  }
}
