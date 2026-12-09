'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

const WEBHOOK_EVENTS = [
  'CAMPAIGN_SYNC',
  'REPORT_GENERATED',
  'ALERT_TRIGGERED',
  'USER_LOGIN',
  'AI_COMPLETED',
] as const;

type WebhookRow = {
  id: string;
  name: string;
  url: string;
  events: string[];
  enabled: boolean;
};

export default function WebhooksPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<string[]>(['ALERT_TRIGGERED']);

  const query = useQuery({
    queryKey: ['webhooks', organizationId],
    queryFn: () => api.getWebhooks(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const webhooks = (query.data || []) as WebhookRow[];

  const createMutation = useMutation({
    mutationFn: () => api.createWebhook(organizationId, token!, { name, url, events }),
    onSuccess: () => {
      setName('');
      setUrl('');
      queryClient.invalidateQueries({ queryKey: ['webhooks', organizationId] });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => api.toggleWebhook(id, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['webhooks', organizationId] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteWebhook(id, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['webhooks', organizationId] }),
  });

  function toggleEvent(event: string) {
    setEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event],
    );
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('webhooksTitle')} subtitle={t('webhooksSubtitle')} />

        <Card>
          <CardHeader>
            <CardTitle>{t('createWebhook')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <div className="space-y-1">
                <label className="text-sm font-medium">{t('labelName')}</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} className="w-48" />
              </div>
              <div className="space-y-1 flex-1 min-w-[200px]">
                <label className="text-sm font-medium">{t('webhookUrl')}</label>
                <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{t('events')}</label>
              <div className="flex flex-wrap gap-2">
                {WEBHOOK_EVENTS.map((event) => (
                  <Button
                    key={event}
                    type="button"
                    variant={events.includes(event) ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => toggleEvent(event)}
                  >
                    {event}
                  </Button>
                ))}
              </div>
            </div>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!name || !url || !events.length || createMutation.isPending}
            >
              {createMutation.isPending ? t('saving') : t('saveRule')}
            </Button>
          </CardContent>
        </Card>

        {query.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : webhooks.length === 0 ? (
          <EmptyState message={t('noWebhooks')} />
        ) : (
          <div className="space-y-3">
            {webhooks.map((hook) => (
              <Card key={hook.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="font-medium">{hook.name}</p>
                    <p className="text-sm text-muted-foreground truncate">{hook.url}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {hook.events?.join(', ')} · {hook.enabled ? t('enabled') : t('disabled')}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button variant="outline" size="sm" onClick={() => toggleMutation.mutate(hook.id)}>
                      {t('toggleRule')}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate(hook.id)}>
                      {t('deleteRule')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
