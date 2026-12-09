import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class BudgetForecastService extends AnalyticsBaseService {
  async getForecast(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const accountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GOOGLE_ADS,
      filters.connectedAccountId,
    );

    const campaigns = accountIds.length
      ? await this.prisma.googleAdsCampaign.findMany({
          where: { connectedAccountId: { in: accountIds } },
        })
      : [];

    const hourly = accountIds.length
      ? await this.prisma.googleAdsHourlyMetric.findMany({
          where: { connectedAccountId: { in: accountIds } },
        })
      : [];

    const totalBudget = campaigns.reduce((s, c) => s + (c.budget || 0), 0);
    const totalSpend = campaigns.reduce((s, c) => s + Number(c.costMicros) / 1_000_000, 0);
    const totalConversions = campaigns.reduce((s, c) => s + c.conversions, 0);
    const totalClicks = campaigns.reduce((s, c) => s + Number(c.clicks), 0);
    const totalImpressions = campaigns.reduce((s, c) => s + Number(c.impressions), 0);

    const daysInData = Math.max(new Set(hourly.map((h) => h.date)).size, 7);
    const dailySpend = totalSpend / daysInData;
    const remainingBudget = Math.max(totalBudget - totalSpend, 0);
    const daysUntilBudgetExhausted =
      dailySpend > 0 && remainingBudget > 0 ? Math.ceil(remainingBudget / dailySpend) : null;

    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dayOfMonth = now.getDate();
    const remainingDays = daysInMonth - dayOfMonth + 1;
    const projectedMonthlySpend = dailySpend * daysInMonth;
    const projectedConversions = (totalConversions / daysInData) * daysInMonth;
    const projectedCpc = totalClicks > 0 ? totalSpend / totalClicks : 0;
    const projectedCtr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;

    return {
      daysUntilBudgetExhausted,
      remainingBudget,
      projectedMonthlySpend,
      projectedConversions,
      projectedCpc,
      projectedCtr,
      dailySpend,
      remainingDays,
      projectedSpendRestOfMonth: dailySpend * remainingDays,
    };
  }
}
