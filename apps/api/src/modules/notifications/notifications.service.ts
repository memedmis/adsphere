import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async create(
    organizationId: string,
    data: {
      type: NotificationType;
      title: string;
      message: string;
      userId?: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    return this.prisma.notification.create({
      data: {
        organizationId,
        type: data.type,
        title: data.title,
        message: data.message,
        userId: data.userId,
        metadata: data.metadata as object,
      },
    });
  }

  async list(organizationId: string, userId: string, unreadOnly?: boolean) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.notification.findMany({
      where: {
        organizationId,
        ...(unreadOnly ? { read: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async markRead(notificationId: string, userId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification) throw new Error('Notification not found');
    await this.organizationAccess.verifyAccess(notification.organizationId, userId);
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { read: true },
    });
  }

  async markAllRead(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    await this.prisma.notification.updateMany({
      where: { organizationId, read: false },
      data: { read: true },
    });
    return { updated: true };
  }

  async deleteNotification(notificationId: string, userId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification) throw new Error('Notification not found');
    await this.organizationAccess.verifyAccess(notification.organizationId, userId);
    await this.prisma.notification.delete({ where: { id: notificationId } });
    return { deleted: true };
  }
}
