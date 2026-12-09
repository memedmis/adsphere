'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ChevronDown, ChevronUp, Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api, ApiError } from '@/lib/api';
import { MonitorFeedback } from './monitor-parts';

export function MonitorTelegramSettings() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [chatId, setChatId] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const [messageVariant, setMessageVariant] = useState<'success' | 'error' | 'info'>('info');

  const configQuery = useQuery({
    queryKey: ['monitor-telegram', organizationId],
    queryFn: () => api.getMonitorTelegramConfig(organizationId!, token!),
    enabled: Boolean(token && organizationId),
  });

  useEffect(() => {
    if (!configQuery.data) return;
    setChatId(configQuery.data.chatId ?? '');
    setEnabled(configQuery.data.enabled ?? true);
  }, [configQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.updateMonitorTelegramConfig(organizationId!, token!, {
        chatId: chatId.trim(),
        enabled,
      }),
    onSuccess: () => {
      setMessageVariant('success');
      setMessage(t('monitorTelegramSaved'));
      queryClient.invalidateQueries({ queryKey: ['monitor-telegram', organizationId] });
    },
    onError: (error) => {
      setMessageVariant('error');
      setMessage(error instanceof ApiError ? error.message : t('monitorTelegramSaveFailed'));
    },
  });

  const testMutation = useMutation({
    mutationFn: () => api.testMonitorTelegram(organizationId!, token!),
    onSuccess: (data) => {
      if (data.sent) {
        setMessageVariant('success');
        setMessage(t('monitorTelegramTestOk'));
      } else {
        setMessageVariant('error');
        setMessage(data.error ?? t('monitorTelegramTestFailed'));
      }
    },
    onError: (error) => {
      setMessageVariant('error');
      setMessage(error instanceof ApiError ? error.message : t('monitorTelegramTestFailed'));
    },
  });

  if (!organizationId || !token) return null;

  const config = configQuery.data;
  const isReady =
    Boolean(config?.globallyEnabled && config?.botConfigured && config?.configured && enabled);

  if (configQuery.isLoading) return null;

  if (isReady && !expanded) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 dark:border-emerald-900/40 dark:bg-emerald-950/20">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-medium text-emerald-900 dark:text-emerald-100">{t('monitorTelegramConnected')}</p>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
              {t('monitorTelegramConnectedHint')} · {chatId}
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" className="gap-1 shrink-0" onClick={() => setExpanded(true)}>
          {t('monitorTelegramShowSettings')}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  const statusMessage = !config?.globallyEnabled
    ? t('monitorTelegramDisabledEnv')
    : !config?.botConfigured
      ? t('monitorTelegramNoBot')
      : config?.configured
        ? t('monitorTelegramReady')
        : t('monitorTelegramNeedsChatId');

  return (
    <Card className={isReady ? 'border-emerald-200/60' : undefined}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base">{t('monitorTelegramTitle')}</CardTitle>
        {isReady && (
          <Button variant="ghost" size="sm" className="gap-1" onClick={() => setExpanded(false)}>
            {t('monitorTelegramHideSettings')}
            <ChevronUp className="h-4 w-4" />
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <MonitorFeedback message={statusMessage} variant={config?.configured ? 'success' : 'info'} />

        <div className="space-y-2">
          <label htmlFor="telegram-chat-id" className="text-sm font-medium">
            {t('monitorTelegramChatId')}
          </label>
          <Input
            id="telegram-chat-id"
            value={chatId}
            onChange={(e) => setChatId(e.target.value)}
            placeholder="-1001234567890"
          />
          <p className="text-xs text-muted-foreground">{t('monitorTelegramChatIdHint')}</p>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 rounded border"
          />
          {t('monitorTelegramEnabled')}
        </label>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={saveMutation.isPending || !chatId.trim()}
            onClick={() => saveMutation.mutate()}
          >
            {t('monitorTelegramSave')}
          </Button>
          <Button
            variant="default"
            className="gap-2"
            disabled={testMutation.isPending}
            onClick={() => testMutation.mutate()}
          >
            <Send className="h-4 w-4" />
            {t('monitorTelegramTest')}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">{t('monitorTelegramNote')}</p>

        {message && <MonitorFeedback message={message} variant={messageVariant} />}
      </CardContent>
    </Card>
  );
}
