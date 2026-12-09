import { Controller, Delete, Get, Param, Patch, Post, Body } from '@nestjs/common';
import { IsEmail, IsEnum, IsString, MinLength } from 'class-validator';
import { ReportFormat, ReportScheduleFrequency } from '@prisma/client';
import { ScheduledReportsService } from './scheduled-reports.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class CreateScheduledReportDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsEnum(ReportScheduleFrequency)
  frequency!: ReportScheduleFrequency;

  @IsEnum(ReportFormat)
  format!: ReportFormat;

  @IsEmail()
  email!: string;
}

@Controller('scheduled-reports')
export class ScheduledReportsController {
  constructor(private readonly scheduledReportsService: ScheduledReportsService) {}

  @Get(':organizationId')
  list(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.scheduledReportsService.list(organizationId, user.id);
  }

  @Post(':organizationId')
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateScheduledReportDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.scheduledReportsService.create(organizationId, user.id, dto);
  }

  @Patch(':reportId/toggle')
  toggle(@Param('reportId') reportId: string, @CurrentUser() user: RequestUser) {
    return this.scheduledReportsService.toggle(reportId, user.id);
  }

  @Delete(':reportId')
  delete(@Param('reportId') reportId: string, @CurrentUser() user: RequestUser) {
    return this.scheduledReportsService.deleteReport(reportId, user.id);
  }
}
