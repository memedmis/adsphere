'use client';

import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthAlert, LoadingSpinner, OtpInput } from '@/components/auth/auth-ui';
import { finishLoginTransition, LoginTransition, type LoginTransitionPhase } from '@/components/auth/login-transition';
import { SavedLoginButton } from '@/components/auth/saved-login-button';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { setAuthSession } from '@/lib/auth-storage';
import { useTranslation } from '@/hooks/use-translation';
import { useLoginPageGuard } from '@/hooks/use-login-page-guard';
import type { AuthUser } from '@adsphere/shared';

const SAVED_EMAIL = 'admin@adsphere.io';
const SAVED_PASSWORD = 'Admin123!';

type LoginStep = 'login' | 'verification';
type TransitionPhase = LoginTransitionPhase;

export default function LoginPage() {
  const { t } = useTranslation();
  useLoginPageGuard();
  const [step, setStep] = useState<LoginStep>('login');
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
      email: SAVED_EMAIL,
      password: SAVED_PASSWORD,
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

  async function handleSavedLogin() {
    if (loading) return;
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
        <div className="space-y-3 pt-2">
          {error && <AuthAlert variant="error">{error}</AuthAlert>}
          <SavedLoginButton
            label={t('authSavedLogin')}
            loadingLabel={t('signingIn')}
            loading={loading}
            onClick={handleSavedLogin}
          />
        </div>
      </AuthLayout>
    </>
  );
}
