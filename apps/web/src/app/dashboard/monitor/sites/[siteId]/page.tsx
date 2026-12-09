'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api, ApiError } from '@/lib/api';
import {
  MonitorFeedback,
  MonitorScoreCard,
  MonitorStatusDot,
  checkHasScreenshot,
  formatMonitorDate,
} from '../../components/monitor-parts';
import {
  MonitorEvidenceItems,
  type MonitorSiteScoreSummary,
} from '../../components/monitor-site-card';
import { MonitorScanOverviewTable } from '../../components/monitor-scan-overview-table';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

function mutationErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : error instanceof Error ? error.message : fallback;
}

export default function MonitorSiteDetailPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const siteId = params.siteId as string;
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [selectedAds, setSelectedAds] = useState('');
  const [selectedGa4, setSelectedGa4] = useState('');
  const [message, setMessage] = useState('');
  const [messageVariant, setMessageVariant] = useState<'info' | 'success' | 'error'>('info');
  const [screenshotLoadingId, setScreenshotLoadingId] = useState<string | null>(null);

  const siteQuery = useQuery({
    queryKey: ['monitor-site', organizationId, siteId],
    queryFn: () => api.getMonitorSite(organizationId!, siteId, token!) as Promise<Record<string, unknown>>,
    enabled: Boolean(token && organizationId && siteId),
  });

  const adsQuery = useQuery({
    queryKey: ['monitor-ads-accounts', organizationId],
    queryFn: () => api.getMonitorAdsAccounts(organizationId!, token!) as Promise<Array<Record<string, unknown>>>,
    enabled: Boolean(token && organizationId),
  });

  const ga4Query = useQuery({
    queryKey: ['monitor-ga4-accounts', organizationId],
    queryFn: () => api.getMonitorGa4Accounts(organizationId!, token!) as Promise<Array<Record<string, unknown>>>,
    enabled: Boolean(token && organizationId),
  });

  const site = siteQuery.data;

  useEffect(() => {
    if (!site) return;
    const connected = site.connectedAccount as { id?: string } | null | undefined;
    if (connected?.id) {
      setSelectedAds(String(connected.id));
    } else if (site.connectedAccountId) {
      setSelectedAds(String(site.connectedAccountId));
    }
    if (site.ga4AccountId) {
      setSelectedGa4(String(site.ga4AccountId));
    }
  }, [site]);

  function showSuccess(text: string) {
    setMessageVariant('success');
    setMessage(text);
  }

  function showError(error: unknown, fallback: string) {
    setMessageVariant('error');
    setMessage(mutationErrorMessage(error, fallback));
  }

  const linkMutation = useMutation({
    mutationFn: () =>
      api.linkMonitorAccounts(organizationId!, siteId, token!, {
        connectedAccountId: selectedAds || undefined,
        ga4AccountId: selectedGa4 || undefined,
      }),
    onSuccess: () => {
      showSuccess('Hesap bağlantıları kaydedildi.');
      queryClient.invalidateQueries({ queryKey: ['monitor-site', organizationId, siteId] });
    },
    onError: (e) => showError(e, 'Hesap bağlantısı kaydedilemedi.'),
  });

  const startMutation = useMutation({
    mutationFn: () => api.startMonitorSite(organizationId!, siteId, token!),
    onSuccess: () => {
      showSuccess('Kontrol başlatıldı.');
      queryClient.invalidateQueries({ queryKey: ['monitor-site', organizationId, siteId] });
    },
    onError: (e) => showError(e, 'Kontrol başlatılamadı.'),
  });

  const discoverMutation = useMutation({
    mutationFn: () => api.discoverMonitorSite(organizationId!, siteId, token!),
    onSuccess: (result) => {
      const adPages = Array.isArray(result.adSubdomains) ? result.adSubdomains.length : 0;
      const adsPages = Array.isArray(result.adsKeywordUrls) ? result.adsKeywordUrls.length : 0;
      showSuccess(
        adPages > 0
          ? `Landing keşfi tamam: ${adPages} reklam alt alan adı, ${adsPages} Ads URL bulundu.`
          : 'Landing sayfaları keşfedildi.',
      );
      queryClient.invalidateQueries({ queryKey: ['monitor-site', organizationId, siteId] });
    },
    onError: (e) => showError(e, 'Keşif başarısız.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteMonitorSite(organizationId!, siteId, token!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitor-dashboard', organizationId] });
      router.push('/dashboard/monitor');
    },
    onError: (e) => showError(e, 'Site silinemedi.'),
  });

  async function openScreenshot(checkId: string) {
    if (!token || !organizationId) return;
    setScreenshotLoadingId(checkId);
    try {
      const blob = await api.getMonitorScreenshotBlob(organizationId, checkId, token);
      const objectUrl = URL.createObjectURL(blob);
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (e) {
      showError(e, 'Screenshot yüklenemedi.');
    } finally {
      setScreenshotLoadingId(null);
    }
  }

  if (siteQuery.isLoading) {
    return (
      <DashboardShell>
        <LoadingCard />
      </DashboardShell>
    );
  }

  if (siteQuery.isError) {
    return (
      <DashboardShell>
        <MonitorFeedback
          message="Site bilgisi yüklenemedi. API sunucusunun çalıştığını kontrol edin."
          variant="error"
        />
      </DashboardShell>
    );
  }

  if (!site) {
    return (
      <DashboardShell>
        <p className="text-muted-foreground">{t('noData')}</p>
      </DashboardShell>
    );
  }

  const landingPages = (site.landingPages as Array<Record<string, unknown>>) ?? [];
  const checks = (site.healthChecks as Array<Record<string, unknown>>) ?? [];
  const alerts = (site.alerts as Array<Record<string, unknown>>) ?? [];
  const scoreSummary = site.scoreSummary as MonitorSiteScoreSummary | null | undefined;
  const latestScanReport = site.latestScanReport as Record<string, unknown> | null | undefined;
  const scanFindings = (latestScanReport?.findings as Array<Record<string, unknown>>) ?? [];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={String(site.name)} subtitle={String(site.url)} />

        <MonitorFeedback message={message} variant={messageVariant} />

        <div className="grid gap-4 sm:grid-cols-3">
          <MonitorScoreCard score={Number(site.healthScore ?? 0)} />
          <Card>
            <CardContent className="py-6">
              <p className="text-sm text-muted-foreground">{t('monitorStatus')}</p>
              <div className="mt-2 flex items-center gap-2">
                <MonitorStatusDot status={String(site.status)} />
                <span className="font-medium">{String(site.status)}</span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {t('monitorLastCheck')}: {formatMonitorDate(site.lastCheckedAt as string)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col gap-2 py-6">
              <Button disabled={startMutation.isPending} onClick={() => startMutation.mutate()}>
                {site.monitoringActive ? t('monitorRunCheck') : t('monitorStart')}
              </Button>
              <Button
                variant="outline"
                disabled={discoverMutation.isPending}
                onClick={() => discoverMutation.mutate()}
              >
                {t('monitorDiscover')}
              </Button>
              <Button
                variant="destructive"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (window.confirm('Bu siteyi ve tüm izleme verilerini silmek istediğinize emin misiniz?')) {
                    deleteMutation.mutate();
                  }
                }}
              >
                Siteyi Sil
              </Button>
            </CardContent>
          </Card>
        </div>

        {scoreSummary && (
          <Card>
            <CardHeader>
              <CardTitle>Skor Özeti ve Düşüş Nedeni</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {scoreSummary.criticalCount > 0 && (
                  <Badge variant="outline" className="bg-red-100 text-red-800 border-red-200">
                    {scoreSummary.criticalCount} kritik
                  </Badge>
                )}
                {scoreSummary.warningCount > 0 && (
                  <Badge variant="outline" className="bg-amber-100 text-amber-900 border-amber-200">
                    {scoreSummary.warningCount} uyarı
                  </Badge>
                )}
                <Badge variant="outline">{scoreSummary.landingPageCount} landing URL</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{scoreSummary.scoreExplanation}</p>
              {latestScanReport?.summary ? (
                <p className="text-xs text-muted-foreground">
                  Son tarama: {formatMonitorDate(latestScanReport.createdAt as string)} —{' '}
                  {String(latestScanReport.summary)}
                </p>
              ) : null}
              {scoreSummary.scanOverview && scoreSummary.scanOverview.length > 0 && (
                <div className="pt-2">
                  <MonitorScanOverviewTable rows={scoreSummary.scanOverview} />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t('monitorLinkAccounts')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Google Ads hesabı landing keşfi için kullanılır. GA4 hesabı site referansı olarak saklanır ve
              dönüşüm kontrollerinde GA4 event doğrulamasına bağlanır.
            </p>
            <div className="flex flex-wrap gap-3">
            <select
              value={selectedAds}
              onChange={(e) => setSelectedAds(e.target.value)}
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="">{t('monitorSelectAds')}</option>
              {(adsQuery.data ?? []).map((acc) => (
                <option key={String(acc.id)} value={String(acc.id)}>
                  {String(acc.accountName ?? acc.externalAccountId)}
                </option>
              ))}
            </select>
            <select
              value={selectedGa4}
              onChange={(e) => setSelectedGa4(e.target.value)}
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="">{t('monitorSelectGa4')}</option>
              {(ga4Query.data ?? []).map((acc) => (
                <option key={String(acc.id)} value={String(acc.id)}>
                  {String(acc.accountName ?? acc.externalAccountId)}
                </option>
              ))}
            </select>
            <Button disabled={linkMutation.isPending} onClick={() => linkMutation.mutate()}>
              {t('monitorSaveAccounts')}
            </Button>
            </div>
            {(site.ga4Account as { accountName?: string | null } | null)?.accountName && (
              <p className="text-xs text-muted-foreground">
                Bağlı GA4: {(site.ga4Account as { accountName?: string }).accountName}
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>
                {t('monitorLandingPages')} ({landingPages.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {landingPages.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('monitorEmptyLanding')}</p>
              ) : (
                landingPages.map((lp) => (
                  <div key={String(lp.id)} className="flex items-center gap-2 rounded border p-2 text-sm">
                    <MonitorStatusDot status={String(lp.status)} />
                    <span className="truncate">{String(lp.url)}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                {t('monitorActiveAlerts')} ({alerts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {alerts.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('monitorEmptyAlerts')}</p>
              ) : (
                alerts.map((a) => (
                  <div key={String(a.id)} className="rounded border p-3 text-sm space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={
                          a.severity === 'CRITICAL'
                            ? 'bg-red-100 text-red-800 border-red-200'
                            : 'bg-amber-100 text-amber-900 border-amber-200'
                        }
                      >
                        {a.severity === 'CRITICAL' ? 'Kritik' : 'Uyarı'}
                      </Badge>
                      <p className="font-medium">{String(a.title)}</p>
                    </div>
                    <p className="text-muted-foreground">{String(a.userMessage)}</p>
                    {a.suggestion ? (
                      <p className="rounded-md border bg-muted/40 p-2 text-xs">{String(a.suggestion)}</p>
                    ) : null}
                    {(a.evidence as { items?: Array<{ label: string; value: string; kind?: string }> } | undefined)
                      ?.items && (
                      <MonitorEvidenceItems
                        items={
                          (a.evidence as { items: Array<{ label: string; value: string; kind?: 'code' | 'text' | 'url' | 'bool' }> })
                            .items
                        }
                      />
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {scanFindings.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Son Tarama Kanıtları ({scanFindings.length} sorun)</CardTitle>
            </CardHeader>
            <CardContent>
              <Accordion type="single" className="w-full">
                {scanFindings.map((finding, index) => {
                  const itemId = `finding-${index}`;
                  return (
                  <AccordionItem key={`${String(finding.issueCode)}-${index}`} value={itemId}>
                    <AccordionTrigger itemValue={itemId} className="text-sm hover:no-underline">
                      <div className="flex min-w-0 items-center gap-2 text-left">
                        <Badge
                          variant="outline"
                          className={
                            finding.severity === 'CRITICAL'
                              ? 'bg-red-100 text-red-800 border-red-200'
                              : 'bg-amber-100 text-amber-900 border-amber-200'
                          }
                        >
                          {finding.severity === 'CRITICAL' ? 'Kritik' : 'Uyarı'}
                        </Badge>
                        <span className="truncate">{String(finding.title ?? finding.issueCode)}</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent itemValue={itemId} className="space-y-2 pb-3">
                      {finding.userMessage ? (
                        <p className="text-sm text-muted-foreground">{String(finding.userMessage)}</p>
                      ) : null}
                      {finding.landingPageUrl ? (
                        <p className="break-all font-mono text-xs text-muted-foreground">
                          {String(finding.landingPageUrl)}
                        </p>
                      ) : null}
                      {finding.suggestion ? (
                        <p className="rounded-md border bg-muted/40 p-2 text-xs">{String(finding.suggestion)}</p>
                      ) : null}
                      {(finding.evidence as { items?: Array<{ label: string; value: string; kind?: 'code' | 'text' | 'url' | 'bool' }> } | undefined)
                        ?.items && (
                        <MonitorEvidenceItems
                          items={
                            (finding.evidence as {
                              items: Array<{ label: string; value: string; kind?: 'code' | 'text' | 'url' | 'bool' }>;
                            }).items
                          }
                        />
                      )}
                    </AccordionContent>
                  </AccordionItem>
                  );
                })}
              </Accordion>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t('monitorRecentChecks')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {checks.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('monitorEmptyChecks')}</p>
            ) : (
              checks.map((check) => (
                <div key={String(check.id)} className="flex items-start gap-2 rounded border p-2 text-sm">
                  <MonitorStatusDot status={String(check.status)} />
                  <div className="min-w-0 flex-1">
                    <p>{String(check.userMessage ?? check.status)}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatMonitorDate(check.createdAt as string)}
                    </p>
                  </div>
                  {checkHasScreenshot(check) && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={screenshotLoadingId === String(check.id)}
                      onClick={() => openScreenshot(String(check.id))}
                    >
                      Screenshot
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Button variant="ghost" onClick={() => router.push('/dashboard/monitor')}>
          ← {t('monitorBack')}
        </Button>
      </div>
    </DashboardShell>
  );
}
