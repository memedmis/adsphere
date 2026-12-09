'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

type NotificationRow = {
  id: string;
  title: string;
  message: string;
  read: boolean;
  type: string;
  createdAt: string;
};

export default function NotificationsPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const query = useQuery({
    queryKey: ['notifications', organizationId, unreadOnly],
    queryFn: () => api.getNotifications(organizationId, token!, unreadOnly),
    enabled: Boolean(token && organizationId),
  });

  const notifications = (query.data || []) as NotificationRow[];

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.markNotificationRead(id, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', organizationId] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.markAllNotificationsRead(organizationId, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', organizationId] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteNotification(id, token!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', organizationId] }),
  });

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('notificationsTitle')} subtitle={t('notificationsSubtitle')} />

        <div className="flex flex-wrap gap-3 items-center">
          <Button
            variant={unreadOnly ? 'default' : 'outline'}
            size="sm"
            onClick={() => setUnreadOnly((v) => !v)}
          >
            {t('unreadOnly')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending || !notifications.length}
          >
            {t('markAllRead')}
          </Button>
        </div>

        {query.isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState message={t('noNotifications')} />
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <Card key={n.id} className={cn(!n.read && 'border-primary/40 bg-primary/5')}>
                <CardContent className="flex flex-wrap items-start justify-between gap-3 py-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="font-medium">{n.title}</p>
                    <p className="text-sm text-muted-foreground">{n.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {!n.read && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => markReadMutation.mutate(n.id)}
                        disabled={markReadMutation.isPending}
                      >
                        {t('markRead')}
                      </Button>
                    )}
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteMutation.mutate(n.id)}
                      disabled={deleteMutation.isPending}
                    >
                      {t('delete')}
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
