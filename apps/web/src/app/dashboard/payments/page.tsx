'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { formatCurrency } from '@/lib/utils';

export default function PaymentsPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const { organizationId } = useOrganization();
  const [csv, setCsv] = useState('');
  const [message, setMessage] = useState('');

  const setupQuery = useQuery({
    queryKey: ['payments-setup', organizationId],
    queryFn: () => api.getPaymentsSetup(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  const paymentsQuery = useQuery({
    queryKey: ['payments', organizationId],
    queryFn: () => api.listPayments(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  const syncMutation = useMutation({
    mutationFn: () => api.syncPayments(organizationId!, token!),
    onSuccess: (result) => {
      setMessage(`${result.processed} kayıt işlendi (${result.created} yeni, ${result.updated} güncelleme)`);
      queryClient.invalidateQueries({ queryKey: ['payments', organizationId] });
      queryClient.invalidateQueries({ queryKey: ['revenue-summary', organizationId] });
      queryClient.invalidateQueries({ queryKey: ['journey-persons', organizationId] });
    },
    onError: (e) => setMessage(e instanceof Error ? e.message : 'Hata'),
  });

  const importMutation = useMutation({
    mutationFn: () => api.importPaymentsCsv(organizationId!, csv, token!),
    onSuccess: (result) => {
      setMessage(`${result.processed} kayıt içe aktarıldı`);
      setCsv('');
      queryClient.invalidateQueries({ queryKey: ['payments', organizationId] });
      queryClient.invalidateQueries({ queryKey: ['revenue-summary', organizationId] });
      queryClient.invalidateQueries({ queryKey: ['journey-persons', organizationId] });
    },
    onError: (e) => setMessage(e instanceof Error ? e.message : 'Hata'),
  });

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('paymentsTitle')}</h1>
          <p className="text-muted-foreground mt-1">{t('paymentsDesc')}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('paymentsTitle')}</CardTitle>
            <CardDescription>
              {setupQuery.data?.configured ? t('quotesConfigured') : t('quotesNotConfigured')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {setupQuery.data?.configured && (
              <Button onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
                {t('paymentsSyncApi')}
              </Button>
            )}
            <div className="space-y-2">
              <textarea
                className="flex min-h-[120px] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                placeholder={t('paymentsCsvPlaceholder')}
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
              />
              <Button
                variant="outline"
                onClick={() => importMutation.mutate()}
                disabled={!csv.trim() || importMutation.isPending}
              >
                {t('paymentsImportCsv')}
              </Button>
            </div>
            {message && <p className="text-sm text-muted-foreground">{message}</p>}
            <p className="text-xs text-muted-foreground">{t('callIngestHint')}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('paymentsTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            {paymentsQuery.isLoading && <Skeleton className="h-24 w-full" />}
            <div className="space-y-2">
              {paymentsQuery.data?.items.map((row) => {
                const p = row as {
                  id: string;
                  contactName?: string;
                  phone?: string;
                  offering?: string;
                  amount: number;
                  currency: string;
                  status: string;
                  paidAt: string;
                  person?: { id: string };
                };
                return (
                  <div key={p.id} className="flex items-center justify-between border rounded-lg p-3">
                    <div>
                      <p className="font-medium text-sm">{p.contactName || p.phone || p.id}</p>
                      <p className="text-xs text-muted-foreground">
                        {[p.offering, new Date(p.paidAt).toLocaleDateString('tr-TR')].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-emerald-600">
                        {formatCurrency(p.amount)} {p.currency}
                      </p>
                      {p.person?.id && (
                        <Link
                          href={`/dashboard/journey/${p.person.id}`}
                          className="text-xs text-primary hover:underline"
                        >
                          {t('customerJourney')}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
