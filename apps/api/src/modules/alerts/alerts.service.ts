import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AlertType, NotificationType, WebhookEventType } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { WebhooksService } from '@/modules/webhooks/webhooks.service';

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly notificationsService: NotificationsService,
    private readonly webhooksService: WebhooksService,
  ) {}

  async listRules(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.alertRule.findMany({
      where: { organizationId },
      include: { events: { take: 5, orderBy: { createdAt: 'desc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRule(
    organizationId: string,
    userId: string,
    data: { type: AlertType; threshold: number; connectedAccountId?: string },
  ) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.alertRule.create({
      data: {
        organizationId,
        type: data.type,
        threshold: data.threshold,
        connectedAccountId: data.connectedAccountId,
      },
    });
  }

  async toggleRule(ruleId: string, userId: string) {
    const rule = await this.prisma.alertRule.findUnique({ where: { id: ruleId } });
    if (!rule) throw new NotFoundException('Kural bulunamadı');
    await this.organizationAccess.verifyAccess(rule.organizationId, userId);
    return this.prisma.alertRule.update({
      where: { id: ruleId },
      data: { enabled: !rule.enabled },
    });
  }

  async deleteRule(ruleId: string, userId: string) {
    const rule = await this.prisma.alertRule.findUnique({ where: { id: ruleId } });
    if (!rule) throw new NotFoundException('Kural bulunamadı');
    await this.organizationAccess.verifyAccess(rule.organizationId, userId);
    await this.prisma.alertRule.delete({ where: { id: ruleId } });
    return { deleted: true };
  }

  async listEvents(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.alertEvent.findMany({
      where: { rule: { organizationId } },
      include: { rule: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async evaluateForAccount(organizationId: string, connectedAccountId: string) {
    const rules = await this.prisma.alertRule.findMany({
      where: {
        organizationId,
        enabled: true,
        OR: [{ connectedAccountId: null }, { connectedAccountId }],
      },
    });

    if (!rules.length) return { triggered: 0 };

    const campaigns = await this.prisma.googleAdsCampaign.findMany({
      where: { connectedAccountId },
    });

    if (!campaigns.length) return { triggered: 0 };

    const totalSpend = campaigns.reduce((sum, c) => sum + Number(c.costMicros) / 1_000_000, 0);
    const totalClicks = campaigns.reduce((sum, c) => sum + Number(c.clicks), 0);
    const totalImpressions = campaigns.reduce((sum, c) => sum + Number(c.impressions), 0);
    const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;
    const cpc = totalClicks > 0 ? totalSpend / totalClicks : 0;
    const conversions = campaigns.reduce((sum, c) => sum + c.conversions, 0);
    const pausedCampaigns = campaigns.filter((c) => c.status === 'PAUSED').length;

    let triggered = 0;

    for (const rule of rules) {
      let shouldTrigger = false;
      let currentValue = 0;
      let message = '';

      switch (rule.type) {
        case AlertType.CTR_DROP:
          currentValue = ctr;
          shouldTrigger = ctr < rule.threshold;
          message = `CTR dropped to ${ctr.toFixed(2)}% (threshold: ${rule.threshold}%)`;
          break;
        case AlertType.CPC_INCREASE:
          currentValue = cpc;
          shouldTrigger = cpc > rule.threshold;
          message = `CPC increased to ${cpc.toFixed(2)} (threshold: ${rule.threshold})`;
          break;
        case AlertType.SPEND_INCREASE:
          currentValue = totalSpend;
          shouldTrigger = totalSpend > rule.threshold;
          message = `Spend reached ${totalSpend.toFixed(2)} (threshold: ${rule.threshold})`;
          break;
        case AlertType.CONVERSIONS_DROP:
          currentValue = conversions;
          shouldTrigger = conversions < rule.threshold;
          message = `Conversions dropped to ${conversions} (threshold: ${rule.threshold})`;
          break;
        case AlertType.CAMPAIGN_PAUSED:
          currentValue = pausedCampaigns;
          shouldTrigger = pausedCampaigns >= rule.threshold;
          message = `${pausedCampaigns} campaigns paused (threshold: ${rule.threshold})`;
          break;
        default:
          break;
      }

      if (shouldTrigger) {
        await this.prisma.alertEvent.create({
          data: { ruleId: rule.id, message, currentValue },
        });
        triggered += 1;
        this.logger.warn(`Alert triggered: ${message}`);

        const notificationTypeMap: Partial<Record<AlertType, NotificationType>> = {
          [AlertType.CTR_DROP]: NotificationType.CTR_DROP,
          [AlertType.CPC_INCREASE]: NotificationType.CPC_INCREASE,
          [AlertType.SPEND_INCREASE]: NotificationType.SPEND_INCREASE,
          [AlertType.CAMPAIGN_PAUSED]: NotificationType.CAMPAIGN_PAUSED,
          [AlertType.BUDGET_EXHAUSTED]: NotificationType.BUDGET_FINISHED,
        };
        const notificationType = notificationTypeMap[rule.type] || NotificationType.SPEND_INCREASE;
        await this.notificationsService.create(organizationId, {
          type: notificationType,
          title: 'Performans alarmı',
          message,
        });
        await this.webhooksService.dispatch(organizationId, WebhookEventType.ALERT_TRIGGERED, {
          ruleId: rule.id,
          type: rule.type,
          message,
          currentValue,
        });
      }
    }

    return { triggered };
  }
}
