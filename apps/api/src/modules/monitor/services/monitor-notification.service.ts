import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { NotificationsService } from '@/modules/notifications/notifications.service';

@Injectable()
export class MonitorNotificationService {
  constructor(private readonly notifications: NotificationsService) {}

  async notifyAlert(
    organizationId: string,
    alert: { id: string; title: string; userMessage: string; issueCode: string; monitorSiteId: string },
  ) {
    return this.notifications.create(organizationId, {
      type: NotificationType.MONITOR_ALERT,
      title: `[Monitor] ${alert.title}`,
      message: alert.userMessage,
      metadata: {
        monitorAlertId: alert.id,
        issueCode: alert.issueCode,
        monitorSiteId: alert.monitorSiteId,
      },
    });
  }

  async sendTest(organizationId: string, userId: string) {
    return this.notifications.create(organizationId, {
      type: NotificationType.MONITOR_ALERT,
      title: 'Ads Monitor Test',
      message: 'Bildirim sistemi başarıyla çalışıyor.',
      userId,
      metadata: { test: true },
    });
  }
}
