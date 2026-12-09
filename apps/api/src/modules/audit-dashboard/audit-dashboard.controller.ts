import { Controller, Get, Param, Query, NotFoundException } from '@nestjs/common';
import { AuditAction } from '@prisma/client';
import { AuditDashboardService } from './audit-dashboard.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('audit')
export class AuditDashboardController {
  constructor(private readonly auditDashboardService: AuditDashboardService) {}

  @Get(':organizationId')
  list(
    @Param('organizationId') organizationId: string,
    @Query('action') action: AuditAction | undefined,
    @Query('search') search: string | undefined,
    @Query('page') page: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.auditDashboardService.listLogs(organizationId, user.id, {
      action,
      search,
      page: page ? parseInt(page, 10) : 1,
    });
  }

  @Get(':organizationId/:logId')
  detail(
    @Param('organizationId') organizationId: string,
    @Param('logId') logId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.auditDashboardService.getDetail(organizationId, logId, user.id).catch(() => {
      throw new NotFoundException('Audit log not found');
    });
  }
}
