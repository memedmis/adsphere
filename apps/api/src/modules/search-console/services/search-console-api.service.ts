import { Injectable } from '@nestjs/common';
import { google } from 'googleapis';
import { ConnectedAccount } from '@prisma/client';
import { GoogleOAuthClientService } from '@/infrastructure/google/google-oauth-client.service';

@Injectable()
export class SearchConsoleApiService {
  constructor(private readonly googleOAuthClient: GoogleOAuthClientService) {}

  async listSites(account: ConnectedAccount) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const searchConsole = google.searchconsole({ version: 'v1', auth });
    const response = await searchConsole.sites.list();
    return (response.data.siteEntry || []).map((site) => ({
      siteUrl: site.siteUrl || '',
      permissionLevel: site.permissionLevel || '',
    }));
  }

  async fetchQueries(account: ConnectedAccount, siteUrl: string) {
    const auth = await this.googleOAuthClient.getAuthenticatedClient(account);
    const searchConsole = google.searchconsole({ version: 'v1', auth });

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 30);

    const format = (date: Date) => date.toISOString().slice(0, 10);

    const response = await searchConsole.searchanalytics.query({
      siteUrl,
      requestBody: {
        startDate: format(startDate),
        endDate: format(endDate),
        dimensions: ['query', 'date'],
        rowLimit: 25000,
      },
    });

    return (response.data.rows || []).map((row) => ({
      query: row.keys?.[0] || '',
      date: row.keys?.[1] || '',
      clicks: row.clicks || 0,
      impressions: row.impressions || 0,
      ctr: row.ctr || 0,
      position: row.position || 0,
    }));
  }
}
