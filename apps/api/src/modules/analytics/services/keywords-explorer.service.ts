import { Injectable, StreamableFile } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { IntegrationProvider } from '@prisma/client';
import { AnalyticsBaseService, AnalyticsFilters } from './analytics-base.service';

@Injectable()
export class KeywordsExplorerService extends AnalyticsBaseService {
  async getKeywords(organizationId: string, userId: string, filters: AnalyticsFilters) {
    const accountIds = await this.verifyAndGetAccountIds(
      organizationId,
      userId,
      IntegrationProvider.GOOGLE_ADS,
      filters.connectedAccountId,
    );
    if (!accountIds.length) return { keywords: [] };

    let keywords = await this.prisma.googleAdsKeyword.findMany({
      where: {
        connectedAccountId: { in: accountIds },
        ...(filters.search ? { text: { contains: filters.search } } : {}),
      },
    });

    keywords = keywords.sort((a, b) => {
      const field = filters.sortBy || 'clicks';
      const dir = filters.sortDir === 'asc' ? 1 : -1;
      const getVal = (row: typeof a) => {
        if (field === 'spend') return Number(row.costMicros);
        if (field === 'clicks') return Number(row.clicks);
        if (field === 'ctr') return row.ctr;
        if (field === 'cpc') return row.averageCpc;
        if (field === 'conversions') return row.conversions;
        if (field === 'cpa') return row.conversions > 0 ? Number(row.costMicros) / row.conversions / 1_000_000 : 0;
        if (field === 'qualityScore') return row.qualityScore || 0;
        return Number(row.clicks);
      };
      return (getVal(a) - getVal(b)) * dir;
    });

    return {
      keywords: keywords.map((k) => {
        const spend = Number(k.costMicros) / 1_000_000;
        const cpa = k.conversions > 0 ? spend / k.conversions : 0;
        return {
          id: k.id,
          keyword: k.text,
          matchType: k.matchType,
          clicks: Number(k.clicks),
          ctr: k.ctr,
          cpc: k.averageCpc,
          spend,
          conversions: k.conversions,
          cpa,
          qualityScore: k.qualityScore,
          impressionShare: k.impressionShare,
          topImpressionRate: k.topImpressionRate,
          landingPage: k.landingPageUrl,
        };
      }),
    };
  }

  async exportKeywords(
    organizationId: string,
    userId: string,
    format: 'csv' | 'excel',
    filters: AnalyticsFilters,
  ) {
    const { keywords } = await this.getKeywords(organizationId, userId, filters);

    if (format === 'csv') {
      const headers = Object.keys(keywords[0] || { keyword: '' });
      const csvLines = [
        headers.join(','),
        ...keywords.map((row) =>
          headers.map((h) => JSON.stringify(String(row[h as keyof typeof row] ?? ''))).join(','),
        ),
      ];
      return new StreamableFile(Buffer.from(csvLines.join('\n'), 'utf-8'), {
        type: 'text/csv; charset=utf-8',
        disposition: 'attachment; filename="keywords.csv"',
      });
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Keywords');
    sheet.columns = [
      { header: 'Keyword', key: 'keyword', width: 30 },
      { header: 'Match Type', key: 'matchType', width: 14 },
      { header: 'Clicks', key: 'clicks', width: 10 },
      { header: 'CTR', key: 'ctr', width: 10 },
      { header: 'CPC', key: 'cpc', width: 10 },
      { header: 'Spend', key: 'spend', width: 12 },
      { header: 'Conversions', key: 'conversions', width: 12 },
      { header: 'CPA', key: 'cpa', width: 10 },
      { header: 'Quality Score', key: 'qualityScore', width: 14 },
      { header: 'Impression Share', key: 'impressionShare', width: 16 },
      { header: 'Top Impression Rate', key: 'topImpressionRate', width: 18 },
      { header: 'Landing Page', key: 'landingPage', width: 40 },
    ];
    sheet.addRows(keywords);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return new StreamableFile(buffer, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: 'attachment; filename="keywords.xlsx"',
    });
  }
}
