'use client';

import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/hooks/use-translation';

const SPLASH_DURATION_MS = 1800;
const REVEAL_AT_MS = 1550;
const HIDE_AT_MS = 2200;

export function AuthPageShell({
  children,
}: {
  children: (contentReady: boolean) => React.ReactNode;
}) {
  const { t } = useTranslation();
  const [progress, setProgress] = useState(0);
  const [showContent, setShowContent] = useState(false);
  const [hideSplash, setHideSplash] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const raw = Math.min(1, elapsed / SPLASH_DURATION_MS);
      const eased = 1 - (1 - raw) ** 2;
      setProgress(Math.round(eased * 100));
      if (raw < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    const revealTimer = setTimeout(() => setShowContent(true), REVEAL_AT_MS);
    const hideTimer = setTimeout(() => setHideSplash(true), HIDE_AT_MS);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(revealTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  return (
    <div className="relative h-screen overflow-hidden">
      {children(showContent)}

      {!hideSplash && (
        <div
          className={cn(
            'auth-splash-overlay fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background',
            showContent && 'auth-splash-exit',
          )}
          aria-hidden={showContent}
        >
          <div className="auth-splash-logo flex flex-col items-center gap-6">
            <div className="auth-splash-icon flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
              <BarChart3 className="h-9 w-9" />
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold tracking-tight text-foreground">{t('appName')}</p>
              <p className="auth-splash-subtitle mt-2 text-sm text-muted-foreground">{t('authSplashSubtitle')}</p>
            </div>
            <div className="w-56 overflow-hidden rounded-full bg-muted px-0.5 py-0.5">
              <div
                className="h-2 rounded-full bg-primary transition-[width] duration-150 ease-out"
                style={{ width: `${Math.max(progress, 4)}%` }}
              />
            </div>
            <p className="text-xs font-medium tabular-nums text-muted-foreground">{progress}%</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function useCountUp(target: number, active: boolean, durationMs = 900) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active) {
      setValue(0);
      return;
    }

    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - t) ** 3;
      setValue(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, durationMs]);

  return value;
}
