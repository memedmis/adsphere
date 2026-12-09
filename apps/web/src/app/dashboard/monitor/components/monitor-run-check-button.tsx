'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api, ApiError } from '@/lib/api';
import { MonitorFeedback } from './monitor-parts';
import { useState } from 'react';

type Props = {
  variant?: 'default' | 'outline';
  size?: 'default' | 'sm';
};

export function MonitorRunCheckButton({ variant = 'default', size = 'default' }: Props) {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [messageVariant, setMessageVariant] = useState<'success' | 'error'>('success');

  const mutation = useMutation({
    mutationFn: () => api.checkAllMonitorSites(organizationId!, token!),
    onSuccess: async (data) => {
      setMessageVariant('success');
      const telegramNote =
        data.telegram && typeof data.telegram === 'object' && 'sent' in data.telegram
          ? (data.telegram as { sent?: boolean }).sent
            ? ` ${t('monitorTelegramSent')}`
            : ` ${t('monitorTelegramNotSent')}`
          : '';
      setMessage(data.message ?? t('monitorRunCheckDone') + telegramNote);
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ['monitor-dashboard', organizationId] }),
        queryClient.refetchQueries({ queryKey: ['monitor-charts', organizationId] }),
        queryClient.invalidateQueries({ queryKey: ['monitor-alerts', organizationId] }),
        queryClient.invalidateQueries({ queryKey: ['monitor-reports', organizationId] }),
        queryClient.invalidateQueries({ queryKey: ['monitor-checks', organizationId] }),
        queryClient.invalidateQueries({ queryKey: ['monitor-audit', organizationId] }),
      ]);
    },
    onError: (error) => {
      setMessageVariant('error');
      setMessage(error instanceof ApiError ? error.message : t('monitorRunCheckFailed'));
    },
  });

  if (!organizationId || !token) return null;

  return (
    <div className="space-y-2">
      <Button
        variant={variant}
        size={size}
        className="gap-2"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        <RefreshCw className={`h-4 w-4 ${mutation.isPending ? 'animate-spin' : ''}`} />
        {mutation.isPending ? t('monitorRunCheckRunning') : t('monitorRunCheckAll')}
      </Button>
      {message && <MonitorFeedback message={message} variant={messageVariant} />}
    </div>
  );
}
