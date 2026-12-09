import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { EnterpriseCacheService } from '@/infrastructure/cache/enterprise-cache.service';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly cacheService: EnterpriseCacheService,
    private readonly demoData: DemoDataService,
  ) {}

  private async getCampaignRows(connectedAccountId: string, userId: string, status?: string) {
    const account = await this.prisma.connectedAccount.findUnique({
      where: { id: connectedAccountId },
    });
    if (!account) throw new NotFoundException('Hesap bulunamadı');
    await this.organizationAccess.verifyAccess(account.organizationId, userId);

    return this.prisma.googleAdsCampaign.findMany({
      where: {
        connectedAccountId,
        ...(status ? { status } : {}),
      },
      orderBy: { costMicros: 'desc' },
    });
  }

  private mapCampaignRows(campaigns: Awaited<ReturnType<typeof this.getCampaignRows>>) {
    return campaigns.map((c) => ({
      campaignId: c.campaignId,
      name: c.name,
      status: c.status,
      spend: Number(c.costMicros) / 1_000_000,
      clicks: Number(c.clicks),
      impressions: Number(c.impressions),
      conversions: c.conversions,
      ctr: c.ctr,
      averageCpc: c.averageCpc,
    }));
  }

  async exportCampaigns(
    connectedAccountId: string,
    userId: string,
    format: 'json' | 'csv' | 'excel' | 'pdf',
    status?: string,
  ) {
    return this.cacheService.getOrSet(
      'reports',
      connectedAccountId,
      () => this.buildCampaignExport(connectedAccountId, userId, format, status),
      undefined,
      `${format}:${status || 'all'}`,
    );
  }

  private async buildCampaignExport(
    connectedAccountId: string,
    userId: string,
    format: 'json' | 'csv' | 'excel' | 'pdf',
    status?: string,
  ) {
    const campaigns = await this.getCampaignRows(connectedAccountId, userId, status);
    const rows = this.mapCampaignRows(campaigns);

    if (format === 'json') {
      return { format, data: rows };
    }

    if (format === 'csv') {
      const headers = Object.keys(rows[0] || { campaignId: '', name: '' });
      const csvLines = [
        headers.join(','),
        ...rows.map((row) =>
          headers.map((header) => JSON.stringify(String(row[header as keyof typeof row] ?? ''))).join(','),
        ),
      ];
      const buffer = Buffer.from(csvLines.join('\n'), 'utf-8');
      return new StreamableFile(buffer, {
        type: 'text/csv; charset=utf-8',
        disposition: `attachment; filename="kampanyalar-${connectedAccountId}.csv"`,
      });
    }

    if (format === 'excel') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Kampanyalar');
      sheet.columns = [
        { header: 'Kampanya ID', key: 'campaignId', width: 16 },
        { header: 'Kampanya', key: 'name', width: 36 },
        { header: 'Durum', key: 'status', width: 12 },
        { header: 'Harcama', key: 'spend', width: 14 },
        { header: 'Tıklama', key: 'clicks', width: 12 },
        { header: 'Gösterim', key: 'impressions', width: 14 },
        { header: 'Dönüşüm', key: 'conversions', width: 12 },
        { header: 'TO', key: 'ctr', width: 10 },
        { header: 'TBM', key: 'averageCpc', width: 10 },
      ];
      sheet.addRows(rows);
      const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
      return new StreamableFile(buffer, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        disposition: `attachment; filename="kampanyalar-${connectedAccountId}.xlsx"`,
      });
    }

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(18).text('AdSphere Kampanya Raporu', { align: 'center' });
      doc.moveDown();
      doc.fontSize(10);

      if (!rows.length) {
        doc.text('Kampanya verisi bulunamadı.');
      } else {
        for (const row of rows.slice(0, 40)) {
          doc.text(
            `${row.name} | Harcama: ${row.spend.toFixed(2)} | Tıklama: ${row.clicks} | Dönüşüm: ${row.conversions}`,
          );
        }
      }

      doc.end();
    });

    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="kampanya-raporu-${connectedAccountId}.pdf"`,
    });
  }

  async exportUnifiedSummary(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    if (this.demoData.isEnabled()) {
      return this.demoData.getReportSummary(organizationId);
    }

    const accounts = await this.prisma.connectedAccount.findMany({
      where: { organizationId, status: 'ACTIVE' },
    });

    const summary = [];

    for (const account of accounts) {
      if (account.provider === 'GOOGLE_ADS') {
        const campaigns = await this.prisma.googleAdsCampaign.findMany({
          where: { connectedAccountId: account.id },
        });
        summary.push({
          provider: account.provider,
          accountName: account.accountName,
          campaigns: campaigns.length,
          spend: campaigns.reduce((s, c) => s + Number(c.costMicros) / 1_000_000, 0),
        });
      }
      if (account.provider === 'GA4') {
        const metrics = await this.prisma.ga4DailyMetric.findMany({
          where: { connectedAccountId: account.id },
        });
        summary.push({
          provider: account.provider,
          accountName: account.accountName,
          sessions: metrics.reduce((s, m) => s + m.sessions, 0),
          users: metrics.reduce((s, m) => s + m.users, 0),
        });
      }
      if (account.provider === 'META_ADS') {
        const campaigns = await this.prisma.metaCampaignInsight.findMany({
          where: { connectedAccountId: account.id },
        });
        summary.push({
          provider: account.provider,
          accountName: account.accountName,
          spend: campaigns.reduce((s, c) => s + c.spend, 0),
          reach: campaigns.reduce((s, c) => s + c.reach, 0),
        });
      }
      if (account.provider === 'CLARITY') {
        const metrics = await this.prisma.clarityDailyMetric.findMany({
          where: { connectedAccountId: account.id },
        });
        summary.push({
          provider: account.provider,
          accountName: account.accountName,
          sessions: metrics.reduce((s, m) => s + m.sessions, 0),
          deadClicks: metrics.reduce((s, m) => s + m.deadClicks, 0),
        });
      }
    }

    return { organizationId, generatedAt: new Date().toISOString(), summary };
  }
}
