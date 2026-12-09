'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';

type BrandingForm = {
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  loginTitle: string;
  loginSubtitle: string;
};

type BrandingData = {
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string;
  loginTitle: string | null;
  loginSubtitle: string | null;
};

export default function WhiteLabelPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<BrandingForm>({
    logoUrl: '',
    faviconUrl: '',
    primaryColor: '#18181b',
    loginTitle: '',
    loginSubtitle: '',
  });

  const query = useQuery({
    queryKey: ['branding', organizationId],
    queryFn: () => api.getBranding(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  useEffect(() => {
    if (query.data) {
      const data = query.data as BrandingData;
      setForm({
        logoUrl: data.logoUrl || '',
        faviconUrl: data.faviconUrl || '',
        primaryColor: data.primaryColor || '#18181b',
        loginTitle: data.loginTitle || '',
        loginSubtitle: data.loginSubtitle || '',
      });
    }
  }, [query.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.updateBranding(organizationId, token!, {
        ...(form.logoUrl && { logoUrl: form.logoUrl }),
        ...(form.faviconUrl && { faviconUrl: form.faviconUrl }),
        primaryColor: form.primaryColor,
        ...(form.loginTitle && { loginTitle: form.loginTitle }),
        ...(form.loginSubtitle && { loginSubtitle: form.loginSubtitle }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['branding', organizationId] }),
  });

  function updateField(key: keyof BrandingForm, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('whiteLabelTitle')} subtitle={t('whiteLabelSubtitle')} />

        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <Card>
              <CardHeader>
                <CardTitle>{t('whiteLabelTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 max-w-lg">
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('logoUrl')}</label>
                  <Input
                    value={form.logoUrl}
                    onChange={(e) => updateField('logoUrl', e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('faviconUrl')}</label>
                  <Input
                    value={form.faviconUrl}
                    onChange={(e) => updateField('faviconUrl', e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('primaryColor')}</label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={form.primaryColor}
                      onChange={(e) => updateField('primaryColor', e.target.value)}
                      className="w-16 h-10 p-1"
                    />
                    <Input
                      value={form.primaryColor}
                      onChange={(e) => updateField('primaryColor', e.target.value)}
                      className="flex-1"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('loginTitle')}</label>
                  <Input
                    value={form.loginTitle}
                    onChange={(e) => updateField('loginTitle', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">{t('loginSubtitle')}</label>
                  <Input
                    value={form.loginSubtitle}
                    onChange={(e) => updateField('loginSubtitle', e.target.value)}
                  />
                </div>
                <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? t('saving') : t('saveBranding')}
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </DashboardShell>
  );
}
