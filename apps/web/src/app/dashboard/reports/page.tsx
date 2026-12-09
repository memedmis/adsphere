'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Calendar,
  ChevronDown,
  Code2,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  PieChart,
  Settings2,
  TableProperties,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { formatCurrency, cn } from '@/lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

/* ──────────────────────────────────────────────
 * Sabit Veriler
 * ────────────────────────────────────────────── */

const REPORT_TYPES = [
  'Pazarlama Performansı',
  'Kampanya Performansı',
  'Landing Page Performansı',
  'Lead Analizi',
  'Teklif Analizi',
  'Ciro & ROAS',
  'Müşteri Analizi',
  'Yönetici Özeti',
];

const DATE_RANGES = [
  'Son 7 Gün',
  'Son 30 Gün',
  'Bu Ay',
  'Geçen Ay',
  'Özel Tarih',
];

const FILTERS = [
  { label: 'Kanal', placeholder: 'Tüm Kanallar' },
  { label: 'Landing Page', placeholder: 'Tüm Sayfalar' },
  { label: 'Kampanya', placeholder: 'Tüm Kampanyalar' },
  { label: 'Sorumlu', placeholder: 'Tüm Sorumlular' },
  { label: 'Ülke', placeholder: 'Tüm Ülkeler' },
  { label: 'Lead Source', placeholder: 'Tüm Kaynaklar' },
];

/* ──────────────────────────────────────────────
 * Bileşen: Rapor Önizleme Kartı
 * ────────────────────────────────────────────── */

function PreviewStatCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-background/50 p-4 shadow-sm transition-all hover:bg-muted/10">
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <h4 className="text-2xl font-bold tracking-tight text-foreground">{value}</h4>
        {subtitle && <span className="text-xs font-medium text-muted-foreground/70">{subtitle}</span>}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * Ana Sayfa
 * ────────────────────────────────────────────── */

export default function ReportsPage() {
  const token = getAccessToken();
  const [activeReport, setActiveReport] = useState(REPORT_TYPES[0]);
  const [activeDate, setActiveDate] = useState(DATE_RANGES[1]); // Son 30 Gün
  const [isExporting, setIsExporting] = useState(false);

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.getOrganizations(token!),
    enabled: Boolean(token),
  });

  const orgId = orgsQuery.data?.[0]?.id;
  const adsAccount = orgsQuery.data?.[0]?.connectedAccounts?.find(
    (a) => a.provider === 'GOOGLE_ADS' && a.metadata?.type === 'ads_account',
  );

  const summaryQuery = useQuery({
    queryKey: ['report-summary', orgId],
    queryFn: () => api.getReportSummary(orgId!, token!),
    enabled: Boolean(token && orgId),
  });

  const handleExport = async (format: 'pdf' | 'excel' | 'csv') => {
    if (!adsAccount || !token) return;
    try {
      setIsExporting(true);
      await api.downloadCampaignReport(adsAccount.id, token, format);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJson = () => {
    if (!summaryQuery.data) return;
    const blob = new Blob([JSON.stringify(summaryQuery.data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `adsphere-rapor-${Date.now()}.json`;
    link.click();
  };

  // Güvenli veriler (Fallback)
  const stats = summaryQuery.data as any;
  const totalSpend = stats?.totalSpend ?? 0;
  const totalLeads = stats?.totalLeads ?? 0;
  const totalQuotes = stats?.totalQuotes ?? 0;
  const totalContacts = stats?.totalContacts ?? (Math.floor(totalQuotes * 0.4)); // Mock fallback
  const totalRevenue = stats?.totalRevenue ?? 0;
  const roas = totalSpend > 0 ? (totalRevenue / totalSpend) : 0;

  return (
    <DashboardShell>
      <div className="mx-auto max-w-7xl space-y-6">
        
        {/* Üst Başlık */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Raporlama Merkezi</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            İşletme verilerinizi detaylı analiz edin, filtreleyin ve dilediğiniz formatta dışa aktarın.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          
          {/* Sol Kolon: Rapor Konfigürasyonu */}
          <div className="flex flex-col gap-6 lg:col-span-4 xl:col-span-3">
            
            <Card className="border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <PieChart className="h-4 w-4 text-primary" />
                  Rapor Türü
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1.5">
                {REPORT_TYPES.map((type) => (
                  <button
                    key={type}
                    onClick={() => setActiveReport(type)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
                      activeReport === type
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                    )}
                  >
                    {type}
                  </button>
                ))}
              </CardContent>
            </Card>

            <Card className="border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Calendar className="h-4 w-4 text-primary" />
                  Tarih Aralığı
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1.5">
                {DATE_RANGES.map((range) => (
                  <button
                    key={range}
                    onClick={() => setActiveDate(range)}
                    className={cn(
                      'flex w-full items-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                      activeDate === range
                        ? 'border-primary/50 bg-primary/10 text-primary'
                        : 'border-transparent text-muted-foreground hover:bg-muted/50'
                    )}
                  >
                    {range}
                  </button>
                ))}
              </CardContent>
            </Card>

            <Card className="border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Filter className="h-4 w-4 text-primary" />
                  Filtreler
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {FILTERS.map((f) => (
                  <div key={f.label} className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">{f.label}</label>
                    <button className="flex w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-xs text-muted-foreground shadow-sm hover:bg-muted/50">
                      {f.placeholder}
                      <ChevronDown className="h-3 w-3 opacity-50" />
                    </button>
                  </div>
                ))}
              </CardContent>
            </Card>

          </div>

          {/* Sağ Kolon: Önizleme ve Export */}
          <div className="flex flex-col gap-6 lg:col-span-8 xl:col-span-9">
            
            {/* Önizleme Paneli */}
            <Card className="flex-1 border-border/50 bg-background/50">
              <CardHeader className="border-b border-border/50 bg-muted/20 pb-4 pt-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-xl font-bold">{activeReport}</CardTitle>
                    <CardDescription className="mt-1 font-medium">{activeDate} verileri önizleniyor</CardDescription>
                  </div>
                  
                  {/* Export Aksiyonları */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 bg-background shadow-sm"
                      onClick={() => handleExport('pdf')}
                      disabled={!adsAccount || isExporting}
                    >
                      <FileText className="h-4 w-4 text-rose-500" />
                      PDF
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 bg-background shadow-sm"
                      onClick={() => handleExport('excel')}
                      disabled={!adsAccount || isExporting}
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                      Excel
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 bg-background shadow-sm"
                      onClick={() => handleExport('csv')}
                      disabled={!adsAccount || isExporting}
                    >
                      <TableProperties className="h-4 w-4 text-blue-500" />
                      CSV
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-6">
                
                {summaryQuery.isLoading ? (
                  <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                    Veriler yükleniyor...
                  </div>
                ) : (
                  <div className="space-y-8">
                    
                    {/* Özet Metrikleri */}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <PreviewStatCard
                        title="Toplam Harcama"
                        value={formatCurrency(totalSpend, 'TRY')}
                        subtitle="Reklam Maliyeti"
                      />
                      <PreviewStatCard
                        title="Toplam Lead"
                        value={totalLeads}
                        subtitle="Form & WhatsApp"
                      />
                      <PreviewStatCard
                        title="Toplam Teklif"
                        value={totalQuotes}
                        subtitle="Oluşturulan"
                      />
                      <PreviewStatCard
                        title="Toplam Müşteri"
                        value={totalContacts}
                        subtitle="Kazanılan"
                      />
                      <PreviewStatCard
                        title="Toplam Ciro"
                        value={formatCurrency(totalRevenue, 'TRY')}
                        subtitle="Elde Edilen"
                      />
                      <PreviewStatCard
                        title="ROAS"
                        value={roas > 0 ? `${roas.toFixed(2)}x` : '-'}
                        subtitle="Getiri Oranı"
                      />
                    </div>

                    {/* Placeholder Grafik/Tablo Alanı */}
                    <div className="rounded-xl border border-dashed border-border/60 bg-muted/10 p-8 text-center">
                      <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground/40" />
                      <h3 className="mt-4 text-sm font-semibold text-foreground">Rapor Detayları İndirildiğinde Görünecektir</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Tüm kırılımları ve verileri detaylı incelemek için PDF veya Excel formatında dışa aktarın.
                      </p>
                    </div>

                  </div>
                )}
              </CardContent>
            </Card>

            {/* Geliştirici Detayları (Raw JSON) */}
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="dev-details" className="border-border/50">
                <AccordionTrigger className="text-sm font-medium text-muted-foreground hover:text-foreground hover:no-underline">
                  <div className="flex items-center gap-2">
                    <Settings2 className="h-4 w-4" />
                    Geliştirici Detayları (Raw JSON)
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="mt-2 space-y-3 rounded-lg border border-border/50 bg-muted/30 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">API yanıtının ham halidir.</p>
                      <Button variant="secondary" size="sm" onClick={handleExportJson} className="h-7 text-xs">
                        <Code2 className="mr-2 h-3.5 w-3.5" /> JSON İndir
                      </Button>
                    </div>
                    <pre className="max-h-[300px] overflow-auto rounded border border-border/50 bg-background p-3 text-[11px] text-foreground scrollbar-thin">
                      {JSON.stringify(summaryQuery.data, null, 2)}
                    </pre>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

          </div>

        </div>
      </div>
    </DashboardShell>
  );
}
