import { Injectable, Logger } from '@nestjs/common';
import { google } from 'googleapis';
import { ConnectedAccount } from '@prisma/client';
import { GoogleOAuthClientService } from '@/infrastructure/google/google-oauth-client.service';

@Injectable()
export class Ga4ApiService {
  private readonly logger = new Logger(Ga4ApiService.name);

  constructor(private readonly googleOAuthClient: GoogleOAuthClientService) {}

  async listProperties(account: ConnectedAccount) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const analyticsAdmin = google.analyticsadmin({ version: 'v1beta', auth });
    const response = await analyticsAdmin.accountSummaries.list();
    const properties: Array<{ propertyId: string; displayName: string }> = [];

    for (const summary of response.data.accountSummaries || []) {
      for (const property of summary.propertySummaries || []) {
        const propertyId = property.property?.replace('properties/', '') || '';
        if (propertyId) {
          properties.push({
            propertyId,
            displayName: property.displayName || propertyId,
          });
        }
      }
    }

    return properties;
  }

  async fetchDailyMetrics(account: ConnectedAccount, propertyId: string) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const analyticsData = google.analyticsdata({ version: 'v1beta', auth });

    const response = await analyticsData.properties.runReport({
      property: `properties/${propertyId}`,
      requestBody: {
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'date' }],
        metrics: [
          { name: 'activeUsers' },
          { name: 'sessions' },
          { name: 'screenPageViews' },
          { name: 'bounceRate' },
          { name: 'averageSessionDuration' },
          { name: 'conversions' },
        ],
      },
    });

    return (response.data.rows || []).map((row) => ({
      date: row.dimensionValues?.[0]?.value || '',
      users: parseInt(row.metricValues?.[0]?.value || '0', 10),
      sessions: parseInt(row.metricValues?.[1]?.value || '0', 10),
      pageViews: parseInt(row.metricValues?.[2]?.value || '0', 10),
      bounceRate: parseFloat(row.metricValues?.[3]?.value || '0'),
      avgEngagementTime: parseFloat(row.metricValues?.[4]?.value || '0'),
      conversions: parseFloat(row.metricValues?.[5]?.value || '0'),
    }));
  }

  async fetchTrafficSources(account: ConnectedAccount, propertyId: string) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const analyticsData = google.analyticsdata({ version: 'v1beta', auth });

    const response = await analyticsData.properties.runReport({
      property: `properties/${propertyId}`,
      requestBody: {
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'date' }, { name: 'sessionSource' }, { name: 'sessionMedium' }],
        metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
      },
    });

    return (response.data.rows || []).map((row) => ({
      date: row.dimensionValues?.[0]?.value || '',
      source: row.dimensionValues?.[1]?.value || '(direct)',
      medium: row.dimensionValues?.[2]?.value || '(none)',
      sessions: parseInt(row.metricValues?.[0]?.value || '0', 10),
      users: parseInt(row.metricValues?.[1]?.value || '0', 10),
    }));
  }

  async fetchLandingPages(account: ConnectedAccount, propertyId: string) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const analyticsData = google.analyticsdata({ version: 'v1beta', auth });

    const response = await analyticsData.properties.runReport({
      property: `properties/${propertyId}`,
      requestBody: {
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        dimensions: [
          { name: 'date' },
          { name: 'landingPagePlusQueryString' },
          { name: 'country' },
          { name: 'sessionCampaignName' },
          { name: 'deviceCategory' },
        ],
        metrics: [
          { name: 'sessions' },
          { name: 'activeUsers' },
          { name: 'bounceRate' },
          { name: 'averageSessionDuration' },
          { name: 'conversions' },
          { name: 'scrolledUsers' },
        ],
      },
    });

    return (response.data.rows || []).map((row) => {
      const sessions = parseInt(row.metricValues?.[0]?.value || '0', 10);
      const conversions = parseFloat(row.metricValues?.[4]?.value || '0');
      const scrolledUsers = parseFloat(row.metricValues?.[5]?.value || '0');
      const users = parseInt(row.metricValues?.[1]?.value || '0', 10);
      return {
        date: row.dimensionValues?.[0]?.value || '',
        pagePath: row.dimensionValues?.[1]?.value || '/',
        country: row.dimensionValues?.[2]?.value || 'all',
        campaign: row.dimensionValues?.[3]?.value || 'all',
        device: row.dimensionValues?.[4]?.value || 'all',
        sessions,
        users,
        bounceRate: parseFloat(row.metricValues?.[2]?.value || '0'),
        avgEngagementTime: parseFloat(row.metricValues?.[3]?.value || '0'),
        scrollPercent: users > 0 ? (scrolledUsers / users) * 100 : 0,
        ctaClicks: 0,
        whatsappClicks: 0,
        formSubmits: 0,
        phoneClicks: 0,
        conversions,
        conversionRate: sessions > 0 ? (conversions / sessions) * 100 : 0,
      };
    });
  }

  async fetchLandingPageEvents(account: ConnectedAccount, propertyId: string) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const analyticsData = google.analyticsdata({ version: 'v1beta', auth });

    const response = await analyticsData.properties.runReport({
      property: `properties/${propertyId}`,
      requestBody: {
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'landingPagePlusQueryString' }, { name: 'eventName' }],
        metrics: [{ name: 'eventCount' }],
        dimensionFilter: {
          filter: {
            fieldName: 'eventName',
            inListFilter: {
              values: [
                'cta_click',
                'whatsapp_click',
                'form_submit',
                'phone_click',
                'generate_lead',
                'purchase',
              ],
            },
          },
        },
      },
    });

    const eventMap = new Map<
      string,
      { ctaClicks: number; whatsappClicks: number; formSubmits: number; phoneClicks: number }
    >();

    for (const row of response.data.rows || []) {
      const pagePath = row.dimensionValues?.[0]?.value || '/';
      const eventName = row.dimensionValues?.[1]?.value || '';
      const count = parseInt(row.metricValues?.[0]?.value || '0', 10);
      const existing = eventMap.get(pagePath) || {
        ctaClicks: 0,
        whatsappClicks: 0,
        formSubmits: 0,
        phoneClicks: 0,
      };
      if (eventName.includes('cta')) existing.ctaClicks += count;
      else if (eventName.includes('whatsapp')) existing.whatsappClicks += count;
      else if (eventName.includes('form')) existing.formSubmits += count;
      else if (eventName.includes('phone')) existing.phoneClicks += count;
      eventMap.set(pagePath, existing);
    }

    return eventMap;
  }

  async fetchUtmMetrics(account: ConnectedAccount, propertyId: string) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const analyticsData = google.analyticsdata({ version: 'v1beta', auth });

    const response = await analyticsData.properties.runReport({
      property: `properties/${propertyId}`,
      requestBody: {
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        dimensions: [
          { name: 'date' },
          { name: 'sessionSource' },
          { name: 'sessionMedium' },
          { name: 'sessionCampaignName' },
          { name: 'sessionManualAdContent' },
          { name: 'sessionManualTerm' },
          { name: 'sessionGoogleAdsCampaignId' },
        ],
        metrics: [
          { name: 'sessions' },
          { name: 'activeUsers' },
          { name: 'conversions' },
        ],
      },
    });

    return (response.data.rows || []).map((row) => ({
      date: row.dimensionValues?.[0]?.value || '',
      utmSource: row.dimensionValues?.[1]?.value || '(direct)',
      utmMedium: row.dimensionValues?.[2]?.value || '(none)',
      utmCampaign: row.dimensionValues?.[3]?.value || '(not set)',
      utmContent: row.dimensionValues?.[4]?.value || '(not set)',
      utmTerm: row.dimensionValues?.[5]?.value || '(not set)',
      gclid: row.dimensionValues?.[6]?.value || '',
      sessions: parseInt(row.metricValues?.[0]?.value || '0', 10),
      users: parseInt(row.metricValues?.[1]?.value || '0', 10),
      conversions: parseFloat(row.metricValues?.[2]?.value || '0'),
      cost: 0,
      clicks: 0,
    }));
  }

  async fetchDeviceMetrics(account: ConnectedAccount, propertyId: string) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const analyticsData = google.analyticsdata({ version: 'v1beta', auth });

    const response = await analyticsData.properties.runReport({
      property: `properties/${propertyId}`,
      requestBody: {
        dateRanges: [{ startDate: '30daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'date' }, { name: 'deviceCategory' }],
        metrics: [
          { name: 'sessions' },
          { name: 'bounceRate' },
        ],
      },
    });

    return (response.data.rows || []).map((row) => ({
      date: row.dimensionValues?.[0]?.value || '',
      device: row.dimensionValues?.[1]?.value || 'unknown',
      sessions: parseInt(row.metricValues?.[0]?.value || '0', 10),
      bounceRate: parseFloat(row.metricValues?.[1]?.value || '0'),
    }));
  }
}
