'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { useTranslation } from '@/hooks/use-translation';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

type ChatMessage = {
  id: string;
  role: string;
  content: string;
  createdAt: string;
};

export default function AiChatPage() {
  const { t } = useTranslation();
  const { organizationId } = useOrganization();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const historyQuery = useQuery({
    queryKey: ['ai-chat', organizationId],
    queryFn: () => api.getAiChatHistory(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const messages = (historyQuery.data || []) as ChatMessage[];

  const sendMutation = useMutation({
    mutationFn: (text: string) => api.sendAiChat(organizationId, text, token!),
    onSuccess: () => {
      setMessage('');
      queryClient.invalidateQueries({ queryKey: ['ai-chat', organizationId] });
    },
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, sendMutation.isPending]);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = message.trim();
    if (!text || sendMutation.isPending) return;
    sendMutation.mutate(text);
  }

  return (
    <DashboardShell>
      <div className="space-y-6 flex flex-col h-[calc(100vh-8rem)]">
        <PageHeader title={t('aiChatTitle')} subtitle={t('aiChatSubtitle')} />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-1 flex-col rounded-xl border bg-card overflow-hidden min-h-0"
        >
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {historyQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-3/4" />
                <Skeleton className="h-12 w-2/3 ml-auto" />
              </div>
            ) : messages.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-12">{t('aiChatEmpty')}</p>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'max-w-[85%] rounded-lg px-4 py-3 text-sm',
                    msg.role === 'user'
                      ? 'ml-auto bg-primary text-primary-foreground'
                      : 'mr-auto bg-muted',
                  )}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  <p className="text-xs opacity-60 mt-1">
                    {new Date(msg.createdAt).toLocaleTimeString()}
                  </p>
                </div>
              ))
            )}
            {sendMutation.isPending && (
              <div className="mr-auto max-w-[85%] rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
                {t('analyzing')}
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t p-4">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('typeMessage')}
              disabled={sendMutation.isPending}
              className="flex-1"
            />
            <Button type="submit" disabled={!message.trim() || sendMutation.isPending}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </motion.div>
      </div>
    </DashboardShell>
  );
}
