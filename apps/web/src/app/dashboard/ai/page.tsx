'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import type { TranslationKey } from '@/lib/i18n';

function insightTypeLabel(type: string, t: (key: TranslationKey) => string) {
  if (type === 'revenue_journey_analysis' || type === 'analyst_revenue') return t('insightTypeRevenue');
  if (type === 'analyst_marketing' || type === 'performance_analysis') return t('insightTypeMarketing');
  if (type === 'analyst_ops') return t('insightTypeOps');
  if (type === 'data_quality_report') return t('insightTypeDataQuality');
  return t('insightTypePerformance');
}

export default function AiPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.getOrganizations(token!),
    enabled: Boolean(token),
  });

  const orgId = orgsQuery.data?.[0]?.id;

  const insightsQuery = useQuery({
    queryKey: ['ai-insights', orgId],
    queryFn: () => api.getAiInsights(orgId!, token!),
    enabled: Boolean(token && orgId),
  });

  const qualityQuery = useQuery({
    queryKey: ['data-quality', orgId],
    queryFn: () => api.getDataQualityReport(orgId!, token!),
    enabled: Boolean(token && orgId),
  });

  const roleMutation = useMutation({
    mutationFn: (role: 'marketing' | 'revenue' | 'ops') =>
      api.analyzeWithRole(orgId!, token!, role),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ai-insights', orgId] }),
  });

  const isAnalyzing = roleMutation.isPending;
  const qualityScore = (qualityQuery.data as { score?: number } | null)?.score;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{t('aiTitle')}</h1>
            <p className="text-muted-foreground mt-1">{t('aiSubtitle')}</p>
            {typeof qualityScore === 'number' && qualityScore < 70 && (
              <p className="text-sm text-amber-700 dark:text-amber-300 mt-2">
                {t('dataQualityScore')}: {qualityScore}/100 — /dashboard/data-quality
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => roleMutation.mutate('marketing')}
              disabled={isAnalyzing || !orgId}
            >
              {isAnalyzing ? t('analyzing') : t('analystRoleMarketing')}
            </Button>
            <Button
              onClick={() => roleMutation.mutate('revenue')}
              disabled={isAnalyzing || !orgId}
            >
              {isAnalyzing ? t('analyzing') : t('analystRoleRevenue')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => roleMutation.mutate('ops')}
              disabled={isAnalyzing || !orgId}
            >
              {isAnalyzing ? t('analyzing') : t('analystRoleOps')}
            </Button>
          </div>
        </div>

        {roleMutation.error && (
          <p className="text-sm text-destructive">
            {roleMutation.error instanceof Error ? roleMutation.error.message : t('loginFailed')}
          </p>
        )}

        <div className="grid gap-4">
          {insightsQuery.data?.map((insight) => (
            <Card key={String(insight.id)}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle>{String(insight.title)}</CardTitle>
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                    {insightTypeLabel(String(insight.insightType ?? ''), t)}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{String(insight.content)}</p>
                <p className="text-xs text-muted-foreground mt-4">{String(insight.createdAt)}</p>
              </CardContent>
            </Card>
          ))}
          {!insightsQuery.data?.length && (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                {t('noInsights')}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
