'use client';

import { cn } from '@/lib/utils';
import { LoadingSpinner } from '@/components/auth/auth-ui';

export function SavedLoginButton({
  label,
  loadingLabel,
  loading,
  onClick,
}: {
  label: string;
  loadingLabel: string;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={cn(
        'saved-login-btn group relative w-full overflow-hidden rounded-2xl',
        'border border-border/50 bg-gradient-to-b from-card via-card to-muted/30',
        'shadow-[0_1px_0_0_hsl(var(--foreground)/0.04)_inset,0_8px_32px_-8px_hsl(var(--primary)/0.18)]',
        'transition-all duration-500 ease-out',
        'hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[0_1px_0_0_hsl(var(--foreground)/0.06)_inset,0_16px_40px_-12px_hsl(var(--primary)/0.28)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2',
        'disabled:pointer-events-none disabled:opacity-70',
      )}
    >
      <span className="saved-login-btn-shimmer pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <span className="saved-login-btn-glow pointer-events-none absolute -inset-px rounded-2xl opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

      <span className="relative flex h-[3.25rem] items-center justify-center gap-2.5 px-6">
        {loading ? (
          <>
            <LoadingSpinner className="h-4 w-4 text-primary" />
            <span className="text-[0.9375rem] font-medium tracking-[0.01em] text-foreground/80">{loadingLabel}</span>
          </>
        ) : (
          <span className="saved-login-btn-label text-[0.9375rem] font-medium tracking-[0.02em] text-foreground">
            {label}
          </span>
        )}
      </span>
    </button>
  );
}
