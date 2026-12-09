import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleAdsApi, Customer } from 'google-ads-api';
import { ConnectedAccount } from '@prisma/client';
import { ConnectedAccountRepository } from '@/modules/integrations/repositories/connected-account.repository';

@Injectable()
export class GoogleAdsApiService {
  private readonly logger = new Logger(GoogleAdsApiService.name);
  private readonly client: GoogleAdsApi;

  constructor(
    private readonly configService: ConfigService,
    private readonly connectedAccountRepository: ConnectedAccountRepository,
  ) {
    this.client = new GoogleAdsApi({
      client_id: this.configService.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      client_secret: this.configService.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      developer_token: this.configService.getOrThrow<string>('GOOGLE_ADS_DEVELOPER_TOKEN'),
    });
  }

  private getCustomer(
    account: ConnectedAccount,
    customerId: string,
    loginCustomerIdOverride?: string,
  ): Customer {
    const tokens = this.connectedAccountRepository.getDecryptedTokens(account);
    const metadata = account.metadata as { loginCustomerId?: string } | null;
    const loginCustomerId =
      loginCustomerIdOverride ??
      metadata?.loginCustomerId ??
      this.configService.get<string>('GOOGLE_ADS_LOGIN_CUSTOMER_ID');

    return this.client.Customer({
      customer_id: customerId.replace(/-/g, ''),
      refresh_token: tokens.refreshToken || tokens.accessToken,
      login_customer_id: loginCustomerId?.replace(/-/g, ''),
    });
  }

  async resolveLoginCustomerId(account: ConnectedAccount, targetCustomerId: string) {
    const configured = this.configService.get<string>('GOOGLE_ADS_LOGIN_CUSTOMER_ID');
    if (configured) return configured.replace(/-/g, '');

    const normalizedTarget = targetCustomerId.replace(/-/g, '');
    const accessible = await this.listAccessibleCustomers(account);
    const managerIds: string[] = [];

    for (const entry of accessible) {
      const candidateId = entry.customerId.replace(/-/g, '');
      if (candidateId === normalizedTarget) continue;

      try {
        const details = await this.getCustomerDetails(account, candidateId);
        if (details.manager) {
          managerIds.push(candidateId);
        }
      } catch {
        try {
          await this.getCustomerDetails(account, normalizedTarget, candidateId);
          return candidateId;
        } catch {
          /* try next */
        }
      }
    }

    for (const managerId of managerIds) {
      try {
        await this.getCustomerDetails(account, normalizedTarget, managerId);
        return managerId;
      } catch {
        /* try next manager */
      }
    }

    return undefined;
  }

  async listAccessibleCustomers(account: ConnectedAccount) {
    const tokens = this.connectedAccountRepository.getDecryptedTokens(account);
    const customers = await this.client.listAccessibleCustomers(tokens.refreshToken || tokens.accessToken);
    return customers.resource_names.map((resource) => {
      const customerId = resource.split('/')[1];
      return { customerId, resourceName: resource };
    });
  }

  async getCustomerDetails(
    account: ConnectedAccount,
    customerId: string,
    loginCustomerId?: string,
  ) {
    const customer = this.getCustomer(account, customerId, loginCustomerId);
    const [result] = await customer.query(`
      SELECT
        customer.id,
        customer.descriptive_name,
        customer.currency_code,
        customer.time_zone,
        customer.manager
      FROM customer
      LIMIT 1
    `);

    const c = result.customer;
    return {
      customerId: String(c?.id),
      descriptiveName: c?.descriptive_name || '',
      currencyCode: c?.currency_code || 'USD',
      timeZone: c?.time_zone || 'UTC',
      manager: c?.manager || false,
    };
  }

  async syncCampaigns(account: ConnectedAccount, customerId: string) {
    const customer = this.getCustomer(account, customerId);
    const results = await customer.query(`
      SELECT
        campaign.id,
        campaign.name,
        campaign.status,
        campaign.advertising_channel_type,
        campaign_budget.amount_micros,
        campaign_budget.type,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value,
        metrics.ctr,
        metrics.average_cpc
      FROM campaign
      WHERE campaign.status != 'REMOVED'
      AND segments.date DURING LAST_30_DAYS
    `);

    return results.map((row) => ({
      campaignId: String(row.campaign?.id),
      name: row.campaign?.name || '',
      status: String(row.campaign?.status),
      advertisingChannel: String(row.campaign?.advertising_channel_type),
      startDate: undefined,
      endDate: undefined,
      budget: row.campaign_budget?.amount_micros
        ? Number(row.campaign_budget.amount_micros) / 1_000_000
        : undefined,
      budgetType: row.campaign_budget?.type ? String(row.campaign_budget.type) : undefined,
      impressions: BigInt(row.metrics?.impressions || 0),
      clicks: BigInt(row.metrics?.clicks || 0),
      costMicros: BigInt(row.metrics?.cost_micros || 0),
      conversions: row.metrics?.conversions || 0,
      conversionValue: row.metrics?.conversions_value || 0,
      ctr: row.metrics?.ctr || 0,
      averageCpc: row.metrics?.average_cpc ? Number(row.metrics.average_cpc) / 1_000_000 : 0,
    }));
  }

  async syncKeywords(account: ConnectedAccount, customerId: string) {
    const customer = this.getCustomer(account, customerId);

    const results = await customer.query(`
      SELECT
        ad_group_criterion.criterion_id,
        ad_group.id,
        campaign.id,
        ad_group_criterion.keyword.text,
        ad_group_criterion.keyword.match_type,
        ad_group_criterion.status,
        ad_group_criterion.quality_info.quality_score,
        ad_group_criterion.final_urls,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.ctr,
        metrics.average_cpc,
        metrics.search_impression_share,
        metrics.top_impression_percentage
      FROM keyword_view
      WHERE ad_group_criterion.status != 'REMOVED'
      AND segments.date DURING LAST_30_DAYS
    `);

    return results.map((row) => ({
      keywordId: String(row.ad_group_criterion?.criterion_id),
      campaignId: String(row.campaign?.id),
      adGroupId: String(row.ad_group?.id),
      text: row.ad_group_criterion?.keyword?.text || '',
      matchType: row.ad_group_criterion?.keyword?.match_type
        ? String(row.ad_group_criterion.keyword.match_type)
        : undefined,
      status: row.ad_group_criterion?.status ? String(row.ad_group_criterion.status) : undefined,
      qualityScore: row.ad_group_criterion?.quality_info?.quality_score ?? undefined,
      landingPageUrl: row.ad_group_criterion?.final_urls?.[0] || undefined,
      impressionShare: row.metrics?.search_impression_share ?? undefined,
      topImpressionRate: row.metrics?.top_impression_percentage ?? undefined,
      impressions: BigInt(row.metrics?.impressions || 0),
      clicks: BigInt(row.metrics?.clicks || 0),
      costMicros: BigInt(row.metrics?.cost_micros || 0),
      conversions: row.metrics?.conversions || 0,
      ctr: row.metrics?.ctr || 0,
      averageCpc: row.metrics?.average_cpc ? Number(row.metrics.average_cpc) / 1_000_000 : 0,
    }));
  }

  async syncDeviceMetrics(account: ConnectedAccount, customerId: string) {
    const customer = this.getCustomer(account, customerId);
    const results = await customer.query(`
      SELECT
        segments.date,
        segments.device,
        metrics.cost_micros,
        metrics.ctr,
        metrics.conversions,
        metrics.clicks,
        metrics.average_cpc
      FROM campaign
      WHERE campaign.status != 'REMOVED'
      AND segments.date DURING LAST_30_DAYS
    `);

    const aggregated = new Map<string, {
      date: string;
      device: string;
      spend: number;
      ctr: number;
      conversions: number;
      clicks: number;
      cpa: number;
    }>();

    for (const row of results) {
      const date = row.segments?.date || '';
      const device = String(row.segments?.device || 'UNKNOWN');
      const key = `${date}|${device}`;
      const spend = Number(row.metrics?.cost_micros || 0) / 1_000_000;
      const conversions = row.metrics?.conversions || 0;
      const existing = aggregated.get(key) || {
        date,
        device,
        spend: 0,
        ctr: 0,
        conversions: 0,
        clicks: 0,
        cpa: 0,
      };
      existing.spend += spend;
      existing.conversions += conversions;
      existing.clicks += Number(row.metrics?.clicks || 0);
      existing.ctr = row.metrics?.ctr || existing.ctr;
      existing.cpa = existing.conversions > 0 ? existing.spend / existing.conversions : 0;
      aggregated.set(key, existing);
    }

    return Array.from(aggregated.values());
  }

  async syncCountryMetrics(account: ConnectedAccount, customerId: string) {
    const customer = this.getCustomer(account, customerId);
    const results = await customer.query(`
      SELECT
        segments.date,
        geographic_view.country_criterion_id,
        metrics.cost_micros,
        metrics.ctr,
        metrics.clicks,
        metrics.conversions,
        metrics.conversions_value
      FROM geographic_view
      WHERE segments.date DURING LAST_30_DAYS
    `);

    return results.map((row) => ({
      date: row.segments?.date || '',
      countryCode: String(row.geographic_view?.country_criterion_id || '0'),
      countryName: String(row.geographic_view?.country_criterion_id || 'Unknown'),
      spend: Number(row.metrics?.cost_micros || 0) / 1_000_000,
      ctr: row.metrics?.ctr || 0,
      clicks: Number(row.metrics?.clicks || 0),
      conversions: row.metrics?.conversions || 0,
      sessions: 0,
      revenue: row.metrics?.conversions_value || 0,
    }));
  }

  async syncHourlyMetrics(account: ConnectedAccount, customerId: string) {
    const customer = this.getCustomer(account, customerId);
    const results = await customer.query(`
      SELECT
        segments.date,
        segments.hour,
        metrics.cost_micros,
        metrics.clicks,
        metrics.ctr,
        metrics.conversions
      FROM campaign
      WHERE campaign.status != 'REMOVED'
      AND segments.date DURING LAST_7_DAYS
    `);

    const aggregated = new Map<string, {
      date: string;
      hour: number;
      spend: number;
      clicks: number;
      ctr: number;
      conversions: number;
    }>();

    for (const row of results) {
      const date = row.segments?.date || '';
      const hour = Number(row.segments?.hour ?? 0);
      const key = `${date}|${hour}`;
      const existing = aggregated.get(key) || {
        date,
        hour,
        spend: 0,
        clicks: 0,
        ctr: 0,
        conversions: 0,
      };
      existing.spend += Number(row.metrics?.cost_micros || 0) / 1_000_000;
      existing.clicks += Number(row.metrics?.clicks || 0);
      existing.conversions += row.metrics?.conversions || 0;
      existing.ctr = row.metrics?.ctr || existing.ctr;
      aggregated.set(key, existing);
    }

    return Array.from(aggregated.values());
  }
}
