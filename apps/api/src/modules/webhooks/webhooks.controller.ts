import { Controller, Delete, Get, Param, Patch, Post, Body } from '@nestjs/common';
import { IsArray, IsEnum, IsString, IsUrl, MinLength } from 'class-validator';
import { WebhookEventType } from '@prisma/client';
import { WebhooksService } from './webhooks.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class CreateWebhookDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsUrl()
  url!: string;

  @IsArray()
  @IsEnum(WebhookEventType, { each: true })
  events!: WebhookEventType[];
}

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Get(':organizationId')
  list(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.webhooksService.list(organizationId, user.id);
  }

  @Post(':organizationId')
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateWebhookDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.webhooksService.create(organizationId, user.id, dto);
  }

  @Patch(':webhookId/toggle')
  toggle(@Param('webhookId') webhookId: string, @CurrentUser() user: RequestUser) {
    return this.webhooksService.toggle(webhookId, user.id);
  }

  @Delete(':webhookId')
  delete(@Param('webhookId') webhookId: string, @CurrentUser() user: RequestUser) {
    return this.webhooksService.deleteWebhook(webhookId, user.id);
  }
}
