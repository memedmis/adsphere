import { Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get(':organizationId')
  list(
    @Param('organizationId') organizationId: string,
    @Query('unreadOnly') unreadOnly: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.notificationsService.list(organizationId, user.id, unreadOnly === 'true');
  }

  @Patch(':notificationId/read')
  markRead(@Param('notificationId') notificationId: string, @CurrentUser() user: RequestUser) {
    return this.notificationsService.markRead(notificationId, user.id);
  }

  @Post(':organizationId/read-all')
  markAllRead(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.notificationsService.markAllRead(organizationId, user.id);
  }

  @Delete(':notificationId')
  delete(@Param('notificationId') notificationId: string, @CurrentUser() user: RequestUser) {
    return this.notificationsService.deleteNotification(notificationId, user.id);
  }
}
