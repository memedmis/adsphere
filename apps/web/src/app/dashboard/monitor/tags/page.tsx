'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, LoadingCard, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { MonitorFeedback, MonitorStatusDot, deriveTagSnapshotStatus, formatMonitorDate } from '../components/monitor-parts';
import { MonitorRunCheckButton } from '../components/monitor-run-check-button';

function TagBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <Badge variant={ok ? 'default' : 'destructive'} className="text-xs">
      {label}: {ok ? '✓' : '✗'}
    </Badge>
  );
}

type Comparison = {
  siteName: string;
  landingPageUrl: string;
  current: Record<string, boolean | string>;
  previous: Record<string, boolean | string> | null;
  changes: Record<string, boolean> | null;
  needsAnotherScan?: boolean;
};

type TagSnapshot = Record<string, unknown> & {
  hostname?: string;
  canonicalUrl?: string;
};

export default function MonitorTagsPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();

  const query = useQuery({
    queryKey: ['monitor-tags', organizationId],
    queryFn: () => api.getMonitorTags(organizationId!, token!) as Promise<TagSnapshot[]>,
    enabled: Boolean(token && organizationId),
  });

  const comparisonQuery = useQuery({
    queryKey: ['monitor-tag-comparison', organizationId],
    queryFn: () => api.getMonitorTagComparison(organizationId!, token!) as Promise<Comparison[]>,
    enabled: Boolean(token && organizationId),
  });

  const snapshots = query.data ?? [];
  const comparisons = comparisonQuery.data ?? [];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <PageHeader title={t('monitorTagsTitle')} subtitle={t('monitorTagsSubtitle')} />
          <MonitorRunCheckButton />
        </div>

        <MonitorFeedback message={t('monitorTagsHostNote')} variant="info" />

        {comparisonQuery.data && comparisons.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">{t('monitorTagComparison')}</h2>
            {comparisons.map((item) => (
              <Card key={item.siteName}>
                <CardContent className="space-y-2 py-4">
                  <p className="font-medium">{item.siteName}</p>
                  <p className="truncate text-xs text-muted-foreground">{item.landingPageUrl}</p>
                  {item.previous && !item.needsAnotherScan && (
                    <p className="text-xs text-muted-foreground">
                      {t('monitorTagCompareDates')
                        .replace('{previous}', formatMonitorDate(item.previous.createdAt as string))
                        .replace('{current}', formatMonitorDate(item.current.createdAt as string))}
                    </p>
                  )}
                  {item.needsAnotherScan ? (
                    <Badge variant="outline">{t('monitorTagNeedsRescan')}</Badge>
                  ) : item.changes ? (
                    <div className="flex flex-wrap gap-2">
                      {item.changes.gtm && <Badge variant="destructive">GTM değişti</Badge>}
                      {item.changes.ga4 && <Badge variant="destructive">GA4 değişti</Badge>}
                      {item.changes.adsConversion && <Badge variant="destructive">Ads Conv. değişti</Badge>}
                      {item.changes.consent && <Badge variant="secondary">Consent değişti</Badge>}
                      {!Object.values(item.changes).some(Boolean) && (
                        <Badge variant="outline">{t('monitorNoChanges')}</Badge>
                      )}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {query.isLoading ? (
          <LoadingCard />
        ) : query.isError ? (
          <MonitorFeedback
            message="Etiket verileri yüklenemedi. API sunucusunun çalıştığını kontrol edin."
            variant="error"
          />
        ) : snapshots.length === 0 ? (
          <EmptyState message={t('monitorEmptyTags')} />
        ) : (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">{t('monitorTagsByHost')}</h2>
            {snapshots.map((snap) => {
              const hostname = String(snap.hostname ?? (snap.monitorSite as { name?: string })?.name ?? '—');
              const url = String(snap.canonicalUrl ?? (snap.landingPage as { url?: string })?.url ?? '');

              return (
                <Card key={hostname}>
                  <CardContent className="space-y-3 py-4">
                    <div className="flex items-center gap-2">
                      <MonitorStatusDot
                        status={deriveTagSnapshotStatus({
                          hasGtm: Boolean(snap.hasGtm),
                          hasGa4: Boolean(snap.hasGa4),
                          hasAdsConversion: Boolean(snap.hasAdsConversion),
                          consentMode: Boolean(snap.consentMode),
                        })}
                      />
                      <div>
                        <p className="font-medium">{hostname}</p>
                        <p className="text-xs text-muted-foreground">
                          {url} · {formatMonitorDate(snap.createdAt as string)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <TagBadge ok={Boolean(snap.hasGtm)} label="GTM" />
                      <TagBadge ok={Boolean(snap.hasGa4)} label="GA4" />
                      <TagBadge ok={Boolean(snap.hasAdsConversion)} label="Ads Conv." />
                      <TagBadge ok={Boolean(snap.consentMode)} label="Consent" />
                      <TagBadge ok={Boolean(snap.enhancedConversion)} label="Enhanced" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
