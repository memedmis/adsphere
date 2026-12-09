'use client';

import Link from 'next/link';
import { BrandLogo } from './brand-logo';
import { useTranslation } from '@/hooks/use-translation';

export function AuthLayout({
  title,
  subtitle,
  children,
  showBackLink = true,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  showBackLink?: boolean;
  step?: 'credentials' | 'verification';
}) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6">
        <BrandLogo size="md" showSlogan={false} className="justify-center" />

        {(title || subtitle) && (
          <div className="space-y-1 text-center">
            {title ? <h1 className="text-lg font-semibold text-foreground">{title}</h1> : null}
            {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
          </div>
        )}

        {children}

        {showBackLink && (
          <p className="text-center text-sm text-muted-foreground">
            <Link href="/auth/login" className="hover:text-primary hover:underline">
              {t('backToSignIn')}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

export function AuthField({
  label,
  htmlFor,
  hint,
  children,
  error,
}: {
  label: string;
  htmlFor: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {hint}
      </div>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export function AuthInputWrap({
  icon: Icon,
  children,
}: {
  icon: React.ElementType;
  children: React.ReactNode;
  focused?: boolean;
}) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      {children}
    </div>
  );
}

export function AuthSecureNote() {
  return null;
}
