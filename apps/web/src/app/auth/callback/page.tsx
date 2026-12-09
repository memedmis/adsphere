'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { setAuthSession } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';

function CallbackHandler() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const accessToken = searchParams.get('accessToken');
    const refreshToken = searchParams.get('refreshToken');

    if (!accessToken || !refreshToken) {
      router.replace('/auth/login');
      return;
    }

    setAuthSession({ accessToken, refreshToken });

    api
      .me(accessToken)
      .then((user) => {
        setAuthSession({ accessToken, refreshToken, user });
        router.replace('/dashboard');
      })
      .catch(() => {
        router.replace('/auth/login');
      });
  }, [router, searchParams]);

  return (
    <AuthLayout title={t('authCallbackTitle')} subtitle={t('authCallbackSubtitle')} showBackLink={false}>
      <div className="auth-step-enter flex flex-col items-center gap-4 py-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{t('authCallbackLoading')}</p>
      </div>
    </AuthLayout>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense>
      <CallbackHandler />
    </Suspense>
  );
}
