'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthAlert, CapsWarning, LoadingSpinner, OtpInput } from '@/components/auth/auth-ui';
import { finishLoginTransition, LoginTransition, type LoginTransitionPhase } from '@/components/auth/login-transition';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { setAuthSession } from '@/lib/auth-storage';
import { useTranslation } from '@/hooks/use-translation';
import { useLoginPageGuard } from '@/hooks/use-login-page-guard';
import type { AuthUser } from '@adsphere/shared';

type LoginStep = 'login' | 'verification';
type TransitionPhase = LoginTransitionPhase;

export default function LoginPage() {
  const { t } = useTranslation();
  useLoginPageGuard();
  const [step, setStep] = useState<LoginStep>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isCapsOn, setIsCapsOn] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [transition, setTransition] = useState<TransitionPhase>('hidden');

  async function redirectToDashboard(accessToken: string, refreshToken: string, user?: AuthUser) {
    setAuthSession({ accessToken, refreshToken, user });
    setTransition('success');
    await finishLoginTransition(setTransition, () => {
      window.location.href = '/dashboard';
    });
  }

  async function completeLogin(twoFactor?: string) {
    const result = await api.login({
      email: email.trim(),
      password,
      twoFactorCode: twoFactor,
    });

    if ('requiresTwoFactor' in result && result.requiresTwoFactor) {
      setTransition('hidden');
      setStep('verification');
      setTwoFactorCode('');
      setError('');
      setLoading(false);
      return;
    }

    if ('accessToken' in result && result.accessToken) {
      await redirectToDashboard(result.accessToken, result.refreshToken, result.user);
      return;
    }

    setTransition('hidden');
    setError(t('invalidLoginResponse'));
    setLoading(false);
  }

  async function handleCredentialsSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading || !email.trim() || !password) return;
    setError('');
    setLoading(true);
    setTransition('loading');

    try {
      await completeLogin();
    } catch (err) {
      setTransition('hidden');
      setError(err instanceof Error ? err.message : t('loginFailed'));
      setLoading(false);
    }
  }

  async function handleVerificationSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading || twoFactorCode.length !== 6) return;

    setError('');
    setLoading(true);
    setTransition('loading');

    try {
      await completeLogin(twoFactorCode);
    } catch (err) {
      setTransition('hidden');
      setError(err instanceof Error ? err.message : t('loginFailed'));
      setLoading(false);
    }
  }

  const transitionOverlay = (
    <LoginTransition
      phase={transition}
      loadingLabel={t('authLoginTransition')}
      successLabel={t('authLoginSuccess')}
    />
  );

  if (step === 'verification') {
    return (
      <>
        {transitionOverlay}
        <AuthLayout title={t('twoFactorLoginTitle')} subtitle={t('twoFactorLoginSubtitle')} showBackLink={false}>
          <form onSubmit={handleVerificationSubmit} className="space-y-4">
            {error && <AuthAlert variant="error">{error}</AuthAlert>}
            <OtpInput value={twoFactorCode} onChange={setTwoFactorCode} disabled={loading} autoFocus />
            <Button type="submit" className="w-full" disabled={loading || twoFactorCode.length !== 6}>
              {loading ? (
                <>
                  <LoadingSpinner />
                  {t('verifying')}
                </>
              ) : (
                t('verifyCode')
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => {
                setStep('login');
                setTwoFactorCode('');
                setError('');
                setTransition('hidden');
              }}
              disabled={loading}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t('backToCredentials')}
            </Button>
          </form>
        </AuthLayout>
      </>
    );
  }

  return (
    <>
      {transitionOverlay}
      <AuthLayout showBackLink={false}>
        <form onSubmit={handleCredentialsSubmit} className="space-y-4 pt-2">
          {error && <AuthAlert variant="error">{error}</AuthAlert>}
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="text-sm font-medium">
              {t('email')}
            </label>
            <Input
              id="login-email"
              type="email"
              autoComplete="username"
              required
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={loading}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-sm font-medium">
                {t('password')}
              </label>
              <Link href="/auth/forgot-password" className="text-xs text-muted-foreground hover:text-foreground">
                {t('forgotPassword')}
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onKeyUp={(event) => setIsCapsOn(event.getModifierState('CapsLock'))}
              disabled={loading}
            />
            <CapsWarning isCapsOn={isCapsOn} />
          </div>
          <Button type="submit" className="w-full" disabled={loading || !email.trim() || !password}>
            {loading ? (
              <>
                <LoadingSpinner />
                {t('signingIn')}
              </>
            ) : (
              t('signIn')
            )}
          </Button>
        </form>
      </AuthLayout>
    </>
  );
}
