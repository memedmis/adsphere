'use client';

import { BarChart3, Hand } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LoadingSpinner } from '@/components/auth/auth-ui';

export type LoginTransitionPhase = 'hidden' | 'loading' | 'success' | 'reveal';

const WAVE_PATH =
  'M 50 -6 C 82 12, 18 28, 50 44 C 82 60, 18 76, 50 92 C 82 108, 18 118, 50 126';

const REVEAL_MS = 2800;
const SUCCESS_MS = 1800;

export function LoginTransition({
  phase,
  loadingLabel,
  successLabel,
}: {
  phase: LoginTransitionPhase;
  loadingLabel: string;
  successLabel: string;
}) {
  if (phase === 'hidden') return null;

  const isSuccess = phase === 'success';
  const isReveal = phase === 'reveal';

  return (
    <div
      className={cn(
        'login-transition fixed inset-0 z-[200] flex items-center justify-center overflow-hidden',
        phase === 'loading' && 'login-transition-in',
        isSuccess && 'login-transition-black',
        isReveal && 'login-transition-reveal',
      )}
      aria-live="polite"
      aria-busy={phase === 'loading'}
    >
      {isReveal && (
        <>
          <svg
            className="login-transition-wave-trail pointer-events-none absolute inset-0 z-20 h-full w-full"
            viewBox="0 0 100 120"
            preserveAspectRatio="none"
            aria-hidden
          >
            <path
              id="login-wave-motion"
              className="login-transition-wave-path"
              d={WAVE_PATH}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="login-transition-hand pointer-events-none absolute z-30 h-14 w-14">
            <div className="login-transition-hand-glow absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full" />
            <Hand className="login-transition-hand-icon relative h-14 w-14 text-white" strokeWidth={1.4} />
          </div>
        </>
      )}

      {(phase === 'loading' || isSuccess) && (
        <div
          className={cn(
            'login-transition-content relative flex flex-col items-center gap-5 px-6 text-center',
            isSuccess && 'login-transition-success-text',
          )}
        >
          {phase === 'loading' && (
            <>
              <div className="login-transition-glow pointer-events-none absolute inset-0 -z-10 rounded-full bg-primary/30 blur-3xl" />

              <div className="login-transition-icon flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-2xl shadow-primary/40">
                <BarChart3 className="h-8 w-8" />
              </div>

              <LoadingSpinner className="h-6 w-6 text-white/90" />

              <div className="space-y-1">
                <p className="text-lg font-semibold text-white">{loadingLabel}</p>
                <div className="mx-auto mt-3 h-1 w-40 overflow-hidden rounded-full bg-white/20">
                  <div className="login-transition-bar h-full rounded-full bg-white" />
                </div>
              </div>
            </>
          )}

          {isSuccess && (
            <div className="relative">
              <div className="login-transition-text-beam pointer-events-none absolute left-1/2 top-1/2 -z-10 h-32 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full" />
              <p className="login-transition-success-label text-xl font-semibold tracking-tight text-white">
                {successLabel}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export async function finishLoginTransition(
  onPhaseChange: (phase: LoginTransitionPhase) => void,
  onComplete: () => void,
) {
  await new Promise((resolve) => setTimeout(resolve, SUCCESS_MS));
  onPhaseChange('reveal');
  await new Promise((resolve) => setTimeout(resolve, REVEAL_MS));
  onComplete();
}
