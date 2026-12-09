'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { formatCurrency, cn } from '@/lib/utils';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  DownloadCloud,
  FileText,
  Filter,
  Globe,
  Link2,
  Megaphone,
  MousePointerClick,
  RefreshCw,
  Search,
  Server,
  Target,
  UploadCloud,
  User,
  X,
  CreditCard
} from 'lucide-react';

/* ──────────────────────────────────────────────
 * Native Date Formatter
 * ────────────────────────────────────────────── */
function formatDate(dateString: string, includeTime = false) {
  if (!dateString) return '-';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '-';
    if (includeTime) {
      return new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
    }
    return new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
  } catch (e) {
    return '-';
  }
}

/* ──────────────────────────────────────────────
 * Bileşen: Slide-over Detay Paneli (Drawer)
 * ────────────────────────────────────────────── */
function QuoteDetailsDrawer({ 
  quote, 
  onClose,
  isSyncing
}: { 
  quote: any; 
  onClose: () => void;
  isSyncing: boolean;
}) {
  if (!quote) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
        <div className="pointer-events-auto w-screen max-w-md transform transition-transform duration-300 ease-in-out">
          <div className="flex h-full flex-col overflow-y-scroll bg-background border-l border-border/50 shadow-xl">
            
            <div className="bg-muted/10 px-6 py-6 border-b border-border/50">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold text-foreground">Teklif Detayları</h2>
                  <p className="text-sm text-muted-foreground mt-1">Teklif No: {quote.id}</p>
                </div>
                <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8 rounded-full">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Müşteri Bilgileri */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" /> Müşteri Bilgileri
                </h3>
                <div className="rounded-lg border border-border/50 bg-background p-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">İsim:</span> <span className="font-medium">{quote.contactName || 'Belirtilmemiş'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Telefon:</span> <span className="font-medium">{quote.phone || 'Yok'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Oluşturulma:</span> <span className="font-medium">{formatDate(quote.quotedAt)}</span></div>
                </div>
              </div>

              {/* CRM & Yolculuk Bilgileri */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" /> CRM ve Yolculuk
                </h3>
                <div className="rounded-lg border border-border/50 bg-background p-4 space-y-3 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">CRM Eşleşmesi:</span>
                    {quote.personId ? (
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Eşleşti
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 gap-1">
                        <Clock className="h-3 w-3" /> Bekleniyor
                      </Badge>
                    )}
                  </div>
                  {quote.personId && (
                    <Button variant="secondary" size="sm" className="w-full mt-2" asChild>
                      <Link href={`/dashboard/journey/${quote.personId}`}>
                        <ArrowRight className="h-4 w-4 mr-2" /> Müşteri Yolculuğunu Görüntüle
                      </Link>
                    </Button>
                  )}
                </div>
              </div>

              {/* Reklam / Kaynak Bilgileri */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-primary" /> Reklam ve Atıf (Attribution)
                </h3>
                <div className="rounded-lg border border-border/50 bg-background p-4 space-y-2 text-sm">
                  {quote.personId ? (
                    <>
                      <div className="flex justify-between"><span className="text-muted-foreground">Kanal:</span> <span className="font-medium">{quote.attribution?.source || 'Bilinmiyor'}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Kampanya:</span> <span className="font-medium">{quote.attribution?.campaign || 'Organik/Doğrudan'}</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Landing Page:</span> <span className="font-medium truncate max-w-[150px]">{quote.attribution?.landingPage || '-'}</span></div>
                    </>
                  ) : (
                    <div className="text-center text-muted-foreground py-2 text-xs">
                      Bu teklif henüz bir müşteriyle eşleşmediği için reklam bilgileri belirlenemedi.
                    </div>
                  )}
                </div>
              </div>

              {/* Teklif ve Hizmet Bilgileri */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" /> Hizmet ve Tutar
                </h3>
                <div className="rounded-lg border border-border/50 bg-background p-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Hizmet:</span> <span className="font-medium">{quote.offering || 'Belirtilmemiş'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Tutar:</span> <span className="font-bold text-lg">{formatCurrency(quote.amount, quote.currency)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Durum:</span> <span className="font-medium">{quote.status}</span></div>
                </div>
              </div>
            </div>

            <div className="border-t border-border/50 p-4 bg-muted/10">
              <Button className="w-full" variant="outline" onClick={onClose} disabled={isSyncing}>Kapat</Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────
 * Ana Sayfa
 * ────────────────────────────────────────────── */
export default function QuotesPage() {
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const { organizationId } = useOrganization();
  
  const [csv, setCsv] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [selectedQuote, setSelectedQuote] = useState<any>(null);

  const setupQuery = useQuery({
    queryKey: ['quotes-setup', organizationId],
    queryFn: () => api.getQuotesSetup(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  const quotesQuery = useQuery({
    queryKey: ['quotes', organizationId],
    queryFn: () => api.listQuotes(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['quotes', organizationId] });
    queryClient.invalidateQueries({ queryKey: ['journey-persons', organizationId] });
  };

  const syncMutation = useMutation({
    mutationFn: () => api.syncQuotes(organizationId!, token!),
    onSuccess: (result) => {
      setMessage(`${result.processed} teklif başarıyla işlendi.`);
      invalidateAll();
    },
    onError: (e) => setMessage(e instanceof Error ? e.message : 'Hata oluştu'),
  });

  const bitrixDealsMutation = useMutation({
    mutationFn: () => api.syncQuotesFromBitrix(organizationId!, token!),
    onSuccess: (result) => {
      setMessage(result.message || `${result.processed} Bitrix anlaşması işlendi.`);
      invalidateAll();
    },
    onError: (e) => setMessage(e instanceof Error ? e.message : 'Hata oluştu'),
  });

  const bitrixContactsMutation = useMutation({
    mutationFn: () => api.syncBitrixContacts(organizationId!, token!),
    onSuccess: (result) => {
      setMessage(`${result.matched} Bitrix kişi eşleştirildi.`);
      invalidateAll();
    },
    onError: (e) => setMessage(e instanceof Error ? e.message : 'Hata oluştu'),
  });

  const importMutation = useMutation({
    mutationFn: () => api.importQuotesCsv(organizationId!, csv, token!),
    onSuccess: (result) => {
      setMessage(`${result.processed} kayıt CSV'den aktarıldı.`);
      setCsv('');
      invalidateAll();
    },
    onError: (e) => setMessage(e instanceof Error ? e.message : 'Hata oluştu'),
  });

  const setup = setupQuery.data;
  const isBusy =
    syncMutation.isPending ||
    bitrixDealsMutation.isPending ||
    bitrixContactsMutation.isPending ||
    importMutation.isPending;

  // Temel istatistikleri hesaplama (Özet Dashboard için)
  const allQuotes = quotesQuery.data?.items || [];
  const totalQuotes = allQuotes.length;
  const matchedQuotes = allQuotes.filter((q: any) => q.personId).length;
  const totalAmount = allQuotes.reduce((acc: number, q: any) => acc + (q.amount || 0), 0);
  const avgAmount = totalQuotes > 0 ? totalAmount / totalQuotes : 0;

  // Arama Filtresi
  const filteredQuotes = allQuotes.filter((q: any) => 
    (q.contactName?.toLowerCase().includes(search.toLowerCase())) ||
    (q.phone?.includes(search)) ||
    (q.id?.includes(search))
  );

  return (
    <DashboardShell>
      <div className="space-y-8">
        
        {/* Üst Başlık */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Teklif ve Reklam Atıfı (Attribution)</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Oluşturulan tüm teklifleri reklam kampanyaları ve müşteri yolculuğu ile eşleştirerek yatırım getirinizi (ROI) analiz edin.
          </p>
        </div>

        {/* ======================= ÜST KPI KARTLARI ======================= */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-border/50 bg-background/50 backdrop-blur">
            <CardContent className="p-5">
              <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <FileText className="h-4 w-4" /> Toplam Teklif
              </p>
              <h4 className="mt-2 text-2xl font-bold tracking-tight">{totalQuotes}</h4>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-emerald-500/5">
            <CardContent className="p-5">
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                <Link2 className="h-4 w-4" /> Eşleşen Teklif
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <h4 className="text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400">{matchedQuotes}</h4>
                <span className="text-xs text-emerald-600/70 dark:text-emerald-400/70">
                  Sistemdeki müşteri profiliyle
                </span>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-background/50 backdrop-blur">
            <CardContent className="p-5">
              <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <CreditCard className="h-4 w-4" /> Toplam Teklif Tutarı
              </p>
              <h4 className="mt-2 text-2xl font-bold tracking-tight">{formatCurrency(totalAmount, 'TRY')}</h4>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-background/50 backdrop-blur">
            <CardContent className="p-5">
              <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Target className="h-4 w-4" /> Ortalama Tutar
              </p>
              <h4 className="mt-2 text-2xl font-bold tracking-tight">{formatCurrency(avgAmount, 'TRY')}</h4>
            </CardContent>
          </Card>
        </div>

        {/* ======================= TABLO BÖLÜMÜ ======================= */}
        <Card className="border-border/50 overflow-hidden">
          
          {/* Filtre ve Arama Barı */}
          <div className="border-b border-border/50 bg-muted/10 p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 flex-1 max-w-sm">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Müşteri adı, Tel, Teklif No..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 bg-background"
                  />
                </div>
                <Button variant="outline" size="icon" className="shrink-0 bg-background">
                  <Filter className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => syncMutation.mutate()} disabled={isBusy} className="gap-2">
                  <RefreshCw className={cn("h-4 w-4", isBusy && "animate-spin")} />
                  Senkronize Et
                </Button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/20 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Teklif No & Tarih</th>
                  <th className="px-4 py-3 font-medium">Müşteri Bilgisi</th>
                  <th className="px-4 py-3 font-medium">Tutar</th>
                  <th className="px-4 py-3 font-medium">CRM Durumu</th>
                  <th className="px-4 py-3 font-medium">Reklam Kaynağı</th>
                  <th className="px-4 py-3 font-medium text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {quotesQuery.isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-4 py-4"><Skeleton className="h-10 w-full" /></td>
                    </tr>
                  ))
                ) : filteredQuotes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                      <FileText className="mx-auto h-8 w-8 opacity-20 mb-3" />
                      <p>Görüntülenecek teklif bulunmuyor.</p>
                      <p className="text-xs mt-1">Sistem senkronize edildiğinde veya aramanızı değiştirdiğinizde teklifler burada listelenir.</p>
                    </td>
                  </tr>
                ) : (
                  filteredQuotes.map((q: any) => (
                    <tr 
                      key={q.id} 
                      className="group transition-colors hover:bg-muted/30 cursor-pointer"
                      onClick={() => setSelectedQuote(q)}
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium text-foreground">{q.id}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{formatDate(q.quotedAt)}</div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium">{q.contactName || 'İsimsiz'}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{q.phone || 'Tel Yok'}</div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium">{formatCurrency(q.amount, q.currency)}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-[120px]">{q.offering || '-'}</div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        {q.personId ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" /> Eşleşti
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                            <Clock className="h-3 w-3" /> Kayıt Yok
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center gap-2">
                          <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-xs truncate max-w-[150px]">
                            {q.personId ? 'Meta / Google Ads' : '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 h-8">
                          Detay <ArrowRight className="ml-1 h-3 w-3" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* ======================= GİZLİ ENTEGRASYON BÖLÜMLERİ ======================= */}
        <div className="space-y-4">
          <Accordion type="single" collapsible className="w-full">
            
            {/* Veri Senkronizasyonu */}
            <AccordionItem value="sync" className="border-border/50 rounded-xl border bg-background px-4">
              <AccordionTrigger className="hover:no-underline text-sm font-semibold">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" /> Veri Senkronizasyonu & Entegrasyon
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pb-6 space-y-6">
                
                {message && (
                  <div className="rounded-md bg-muted/50 p-3 text-sm text-foreground border border-border/50">
                    <span className="font-medium mr-2">Sistem Mesajı:</span> {message}
                  </div>
                )}

                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {/* Quote API */}
                  <div className="space-y-3 p-4 rounded-lg border border-border/50 bg-muted/10">
                    <div>
                      <h4 className="font-semibold text-sm">Teklif API</h4>
                      <p className="text-xs text-muted-foreground mt-1">Harici sistemdeki yeni teklifleri manuel tetikleyerek içeri çekin.</p>
                    </div>
                    <Button onClick={() => syncMutation.mutate()} disabled={!setup?.configured || !setup?.hasToken || isBusy} variant="secondary" size="sm" className="w-full">
                      <DownloadCloud className="h-3 w-3 mr-2" /> Teklifleri Çek
                    </Button>
                  </div>
                  
                  {/* Bitrix24 */}
                  <div className="space-y-3 p-4 rounded-lg border border-border/50 bg-muted/10">
                    <div>
                      <h4 className="font-semibold text-sm">Bitrix24 CRM</h4>
                      <p className="text-xs text-muted-foreground mt-1">Müşteri (Lead) ve anlaşma kayıtlarını manuel senkronize edin.</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" className="flex-1 px-0" onClick={() => bitrixContactsMutation.mutate()} disabled={!setup?.bitrix24?.configured || isBusy}>
                        <User className="h-3 w-3 mr-1" /> Kişiler
                      </Button>
                      <Button variant="secondary" size="sm" className="flex-1 px-0" onClick={() => bitrixDealsMutation.mutate()} disabled={!setup?.bitrix24?.configured || isBusy}>
                        <FileText className="h-3 w-3 mr-1" /> Teklifler
                      </Button>
                    </div>
                  </div>

                  {/* CSV İçe Aktarım */}
                  <div className="space-y-3 p-4 rounded-lg border border-border/50 bg-muted/10">
                    <div>
                      <h4 className="font-semibold text-sm">CSV İçe Aktar</h4>
                      <p className="text-xs text-muted-foreground mt-1">Teklif verilerini toplu olarak içeri aktarmak için CSV yapıştırın.</p>
                    </div>
                    <textarea
                      className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                      placeholder="Tarih, Tutar, İsim..."
                      value={csv}
                      onChange={(e) => setCsv(e.target.value)}
                    />
                    <Button variant="secondary" size="sm" className="w-full" onClick={() => importMutation.mutate()} disabled={!csv.trim() || isBusy}>
                      <UploadCloud className="h-3 w-3 mr-2" /> Aktar
                    </Button>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
            
            {/* Teknik Bilgiler */}
            <AccordionItem value="tech" className="border-border/50 rounded-xl border bg-background px-4 mt-4">
              <AccordionTrigger className="hover:no-underline text-sm font-semibold">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-muted-foreground" /> Teknik Bilgiler & Yapılandırma
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pb-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Teklif API Bağlantısı</p>
                    <p className="text-sm font-medium">
                      {setup?.configured && setup?.hasToken
                        ? `${setup.provider ?? 'Teklif API'} (${setup.baseUrl}) - ✅ Aktif`
                        : 'Yapılandırılmamış veya Token eksik.'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Bitrix24 Webhook</p>
                    <p className="text-sm font-medium truncate max-w-full">
                      {setup?.bitrix24?.configured ? setup.bitrix24.webhookUrl : '❌ .env dosyasında ayarlanmamış'}
                    </p>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

          </Accordion>
        </div>

      </div>

      {/* Drawer */}
      <QuoteDetailsDrawer 
        quote={selectedQuote} 
        onClose={() => setSelectedQuote(null)} 
        isSyncing={isBusy}
      />
    </DashboardShell>
  );
}
