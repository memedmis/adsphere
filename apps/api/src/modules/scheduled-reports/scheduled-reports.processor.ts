import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { ReportsService } from '@/modules/reports/reports.service';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { NotificationType } from '@prisma/client';
import { SCHEDULED_REPORTS_QUEUE, SCHEDULED_REPORTS_JOB } from './scheduled-reports.constants';

@Processor(SCHEDULED_REPORTS_QUEUE)
export class ScheduledReportsProcessor extends WorkerHost {
  private readonly logger = new Logger(ScheduledReportsProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly reportsService: ReportsService,
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (job.name !== SCHEDULED_REPORTS_JOB.RUN_DUE) return;

    const dueReports = await this.prisma.scheduledReport.findMany({
      where: { enabled: true, nextRunAt: { lte: new Date() } },
    });

    for (const report of dueReports) {
      try {
        const summary = await this.reportsService.exportUnifiedSummary(
          report.organizationId,
          report.userId,
        );
        const smtpHost = this.configService.get('SMTP_HOST');
        if (smtpHost) {
          const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: parseInt(this.configService.get('SMTP_PORT') || '587', 10),
            auth: {
              user: this.configService.get('SMTP_USER'),
              pass: this.configService.get('SMTP_PASS'),
            },
          });
          await transporter.sendMail({
            from: this.configService.get('SMTP_FROM') || 'noreply@adsphere.io',
            to: report.email,
            subject: `AdSphere Rapor: ${report.name}`,
            text: JSON.stringify(summary, null, 2),
          });
        }

        await this.notificationsService.create(report.organizationId, {
          type: NotificationType.AI_REPORT_READY,
          title: 'Zamanlanmış rapor gönderildi',
          message: `${report.name} raporu ${report.email} adresine gönderildi.`,
          userId: report.userId,
        });

        const nextRun = new Date();
        if (report.frequency === 'DAILY') nextRun.setDate(nextRun.getDate() + 1);
        if (report.frequency === 'WEEKLY') nextRun.setDate(nextRun.getDate() + 7);
        if (report.frequency === 'MONTHLY') nextRun.setMonth(nextRun.getMonth() + 1);

        await this.prisma.scheduledReport.update({
          where: { id: report.id },
          data: { lastRunAt: new Date(), nextRunAt: nextRun },
        });
      } catch (error) {
        this.logger.error(`Scheduled report failed: ${report.id}`, error);
      }
    }
  }
}
