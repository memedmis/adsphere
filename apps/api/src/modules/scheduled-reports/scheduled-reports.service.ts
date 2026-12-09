import { Injectable, NotFoundException } from '@nestjs/common';
import { ReportFormat, ReportScheduleFrequency } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

@Injectable()
export class ScheduledReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  private computeNextRun(frequency: ReportScheduleFrequency): Date {
    const next = new Date();
    if (frequency === ReportScheduleFrequency.DAILY) next.setDate(next.getDate() + 1);
    if (frequency === ReportScheduleFrequency.WEEKLY) next.setDate(next.getDate() + 7);
    if (frequency === ReportScheduleFrequency.MONTHLY) next.setMonth(next.getMonth() + 1);
    next.setHours(8, 0, 0, 0);
    return next;
  }

  async list(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.scheduledReport.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    organizationId: string,
    userId: string,
    data: { name: string; frequency: ReportScheduleFrequency; format: ReportFormat; email: string },
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.scheduledReport.create({
      data: {
        organizationId,
        userId,
        name: data.name,
        frequency: data.frequency,
        format: data.format,
        email: data.email,
        nextRunAt: this.computeNextRun(data.frequency),
      },
    });
  }

  async toggle(reportId: string, userId: string) {
    const report = await this.prisma.scheduledReport.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('Rapor bulunamadı');
    await this.organizationAccess.verifyAccess(report.organizationId, userId);
    return this.prisma.scheduledReport.update({
      where: { id: reportId },
      data: { enabled: !report.enabled },
    });
  }

  async deleteReport(reportId: string, userId: string) {
    const report = await this.prisma.scheduledReport.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('Rapor bulunamadı');
    await this.organizationAccess.verifyAccess(report.organizationId, userId);
    await this.prisma.scheduledReport.delete({ where: { id: reportId } });
    return { deleted: true };
  }
}
