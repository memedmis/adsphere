'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { AuthField, AuthInputWrap, AuthLayout } from '@/components/auth/auth-layout';
import { AuthAlert, LoadingSpinner } from '@/components/auth/auth-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const result = await api.forgotPassword(email);
      setMessage(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('loginFailed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title={t('resetPasswordTitle')} subtitle={t('resetPasswordSubtitle')}>
      <form onSubmit={handleSubmit} className="auth-step-enter space-y-4">
        {error && <AuthAlert variant="error">{error}</AuthAlert>}
        {message && <AuthAlert variant="success">{message}</AuthAlert>}

        <AuthField label={t('email')} htmlFor="email">
          <AuthInputWrap icon={Mail}>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ornek@sirket.com"
              required
              autoComplete="email"
              className="pl-9"
            />
          </AuthInputWrap>
        </AuthField>

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? (
            <>
              <LoadingSpinner />
              {t('sending')}
            </>
          ) : (
            t('sendResetLink')
          )}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          <Link
            href="/auth/login"
            className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            {t('backToSignIn')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
