import { Injectable, Logger } from '@nestjs/common';
import { ConnectedAccount } from '@prisma/client';

interface MetaInsightRow {
  campaign_id?: string;
  campaign_name?: string;
  date_start?: string;
  spend?: string;
  reach?: string;
  impressions?: string;
  clicks?: string;
  cpm?: string;
  ctr?: string;
  frequency?: string;
  actions?: Array<{ action_type: string; value: string }>;
}

@Injectable()
export class MetaAdsApiService {
  private readonly logger = new Logger(MetaAdsApiService.name);
  private readonly graphVersion = 'v21.0';

  async fetchCampaignInsights(_account: ConnectedAccount, adAccountId: string, accessToken: string) {
    const url = new URL(
      `https://graph.facebook.com/${this.graphVersion}/act_${adAccountId.replace('act_', '')}/insights`,
    );
    url.searchParams.set('fields', 'campaign_id,campaign_name,spend,reach,impressions,clicks,cpm,ctr,frequency,actions,date_start');
    url.searchParams.set('level', 'campaign');
    url.searchParams.set('date_preset', 'last_30d');
    url.searchParams.set('access_token', accessToken);

    const response = await fetch(url.toString());
    if (!response.ok) {
      const errorBody = await response.text();
      this.logger.error(`Meta API error: ${errorBody}`);
      throw new Error(`Meta API request failed: ${response.status}`);
    }

    const payload = (await response.json()) as { data?: MetaInsightRow[] };
    return (payload.data || []).map((row) => {
      const leadsAction = row.actions?.find((action) => action.action_type === 'lead');
      const conversionAction = row.actions?.find((action) =>
        ['offsite_conversion', 'purchase', 'complete_registration'].includes(action.action_type),
      );

      return {
        campaignId: row.campaign_id || '',
        campaignName: row.campaign_name || '',
        date: row.date_start || new Date().toISOString().slice(0, 10),
        spend: parseFloat(row.spend || '0'),
        reach: parseInt(row.reach || '0', 10),
        impressions: parseInt(row.impressions || '0', 10),
        clicks: parseInt(row.clicks || '0', 10),
        cpm: parseFloat(row.cpm || '0'),
        ctr: parseFloat(row.ctr || '0'),
        frequency: parseFloat(row.frequency || '0'),
        leads: parseInt(leadsAction?.value || '0', 10),
        conversions: parseFloat(conversionAction?.value || '0'),
      };
    });
  }

  async validateAdAccount(adAccountId: string, accessToken: string) {
    const url = new URL(`https://graph.facebook.com/${this.graphVersion}/act_${adAccountId.replace('act_', '')}`);
    url.searchParams.set('fields', 'name,account_id,currency');
    url.searchParams.set('access_token', accessToken);

    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error('Invalid Meta ad account or access token');
    }

    return response.json() as Promise<{ name?: string; account_id?: string; currency?: string }>;
  }
}
