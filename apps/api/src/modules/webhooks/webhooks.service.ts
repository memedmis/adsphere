import { Injectable, NotFoundException } from '@nestjs/common';
import { createHmac, randomBytes } from 'crypto';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { WebhookEventType } from '@prisma/client';

/** Signing secret size for outgoing webhooks (256 bits, hex-encoded to 64 chars). */
const WEBHOOK_SECRET_BYTES = 32;

@Injectable()
export class WebhooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  async list(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.webhook.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    organizationId: string,
    userId: string,
    data: { name: string; url: string; events: WebhookEventType[] },
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const secret = randomBytes(WEBHOOK_SECRET_BYTES).toString('hex');
    return this.prisma.webhook.create({
      data: {
        organizationId,
        name: data.name,
        url: data.url,
        secret,
        events: JSON.stringify(data.events),
      },
    });
  }

  async toggle(webhookId: string, userId: string) {
    const webhook = await this.prisma.webhook.findUnique({ where: { id: webhookId } });
    if (!webhook) throw new NotFoundException('Webhook bulunamadı');
    await this.organizationAccess.verifyAccess(webhook.organizationId, userId);
    return this.prisma.webhook.update({
      where: { id: webhookId },
      data: { enabled: !webhook.enabled },
    });
  }

  async deleteWebhook(webhookId: string, userId: string) {
    const webhook = await this.prisma.webhook.findUnique({ where: { id: webhookId } });
    if (!webhook) throw new NotFoundException('Webhook bulunamadı');
    await this.organizationAccess.verifyAccess(webhook.organizationId, userId);
    await this.prisma.webhook.delete({ where: { id: webhookId } });
    return { deleted: true };
  }

  async dispatch(organizationId: string, event: WebhookEventType, payload: Record<string, unknown>) {
    const webhooks = await this.prisma.webhook.findMany({
      where: { organizationId, enabled: true },
    });

    for (const webhook of webhooks) {
      const events = JSON.parse(webhook.events) as string[];
      if (!events.includes(event)) continue;

      const body = JSON.stringify({ event, payload, timestamp: new Date().toISOString() });
      const signature = createHmac('sha256', webhook.secret).update(body).digest('hex');

      try {
        const response = await fetch(webhook.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-AdSphere-Signature': signature,
          },
          body,
        });

        await this.prisma.webhookDelivery.create({
          data: {
            webhookId: webhook.id,
            event,
            payload: body,
            statusCode: response.status,
            responseBody: (await response.text()).slice(0, 2000),
            success: response.ok,
          },
        });
      } catch (error) {
        await this.prisma.webhookDelivery.create({
          data: {
            webhookId: webhook.id,
            event,
            payload: body,
            success: false,
            responseBody: error instanceof Error ? error.message : 'Delivery failed',
          },
        });
      }
    }
  }
}
