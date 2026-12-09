'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

const AUDIT_ACTIONS = [
  'LOGIN',
  'LOGOUT',
  'REGISTER',
  'GOOGLE_CONNECT',
  'SYNC_START',
  'SYNC_COMPLETE',
  'SYNC_ERROR',
] as const;

type AuditLogRow = {
  id: string;
  who: string;
  action: string;
  resource: string;
  resourceId: string | null;
  when: string;
  ip: string | null;
  browser: string | null;
  os?: string | null;
  oldValue?: unknown;
  newValue?: unknown;
};

export default function AuditPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const [action, setAction] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLogRow | null>(null);

  const query = useQuery({
    queryKey: ['audit-logs', organizationId, action, search, page],
    queryFn: () =>
      api.getAuditLogs(organizationId, token!, {
        ...(action && { action }),
        ...(search && { search }),
        page: String(page),
      }),
    enabled: Boolean(token && organizationId),
  });

  const data = query.data as {
    items?: AuditLogRow[];
    total?: number;
    page?: number;
    totalPages?: number;
  } | undefined;

  const items = data?.items || [];
  const totalPages = data?.totalPages || 1;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('auditTitle')} subtitle={t('auditSubtitle')} />

        <div className="flex flex-wrap gap-3">
          <Input
            placeholder={t('searchPlaceholder')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            <option value="">{t('filterAll')}</option>
            {AUDIT_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : items.length === 0 ? (
          <EmptyState message={t('noAuditLogs')} />
        ) : (
          <>
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="px-4 py-3 text-left font-medium">{t('who')}</th>
                      <th className="px-4 py-3 text-left font-medium">{t('action')}</th>
                      <th className="px-4 py-3 text-left font-medium">{t('resource')}</th>
                      <th className="px-4 py-3 text-left font-medium">{t('when')}</th>
                      <th className="px-4 py-3 text-left font-medium">{t('ip')}</th>
                      <th className="px-4 py-3 text-left" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((log) => (
                      <tr key={log.id} className="border-b">
                        <td className="px-4 py-3">{log.who}</td>
                        <td className="px-4 py-3 font-mono text-xs">{log.action}</td>
                        <td className="px-4 py-3">{log.resource}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {new Date(log.when).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{log.ip || '—'}</td>
                        <td className="px-4 py-3">
                          {Boolean(log.oldValue || log.newValue) && (
                            <Button size="sm" variant="outline" onClick={() => setSelectedLog(log)}>
                              {t('diffViewer')}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            {selectedLog && (
              <Card>
                <CardContent className="p-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-sm font-medium mb-2">{t('oldValue')}</p>
                    <pre className="text-xs bg-muted p-3 rounded-md overflow-auto">
                      {JSON.stringify(selectedLog.oldValue, null, 2) || '—'}
                    </pre>
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-2">{t('newValue')}</p>
                    <pre className="text-xs bg-muted p-3 rounded-md overflow-auto">
                      {JSON.stringify(selectedLog.newValue, null, 2) || '—'}
                    </pre>
                  </div>
                  <Button variant="ghost" onClick={() => setSelectedLog(null)}>
                    {t('cancel')}
                  </Button>
                </CardContent>
              </Card>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  ←
                </Button>
                <span className="text-sm text-muted-foreground">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  →
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
