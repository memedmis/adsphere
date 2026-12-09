'use client';

import { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

export function AuthStepTabs({
  steps,
  current,
}: {
  steps: Array<{ id: string; label: string }>;
  current: number;
}) {
  return (
    <div className="mb-1 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
      {steps.map((step, index) => {
        const active = index === current;
        const done = index < current;

        return (
          <div
            key={step.id}
            className={cn(
              'flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors',
              active && 'bg-background text-foreground shadow-sm',
              !active && 'text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-semibold',
                active && 'bg-primary text-primary-foreground',
                done && !active && 'bg-success/15 text-success',
                !active && !done && 'bg-muted-foreground/15 text-muted-foreground',
              )}
            >
              {done ? <CheckCircle2 className="h-3 w-3" /> : index + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function AuthAlert({
  variant,
  children,
}: {
  variant: 'error' | 'success';
  children: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm',
        variant === 'error' && 'border-destructive/25 bg-destructive/5 text-destructive',
        variant === 'success' && 'border-success/25 bg-success/5 text-success',
      )}
    >
      {variant === 'error' ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span className="leading-relaxed">{children}</span>
    </div>
  );
}

export function CapsWarning({ isCapsOn }: { isCapsOn: boolean }) {
  if (!isCapsOn) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-1.5 text-xs text-warning"
    >
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
      <span>Caps Lock açık</span>
    </div>
  );
}

export function LoadingSpinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn('h-4 w-4 animate-spin', className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3.5" />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = value.padEnd(length, ' ').slice(0, length).split('');

  useEffect(() => {
    if (autoFocus) {
      inputsRef.current[0]?.focus();
    }
  }, [autoFocus]);

  const updateAt = (index: number, nextChar: string) => {
    const chars = value.padEnd(length, ' ').slice(0, length).split('');
    chars[index] = nextChar;
    onChange(chars.join('').replace(/\s/g, '').slice(0, length));
  };

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      updateAt(index, '');
      return;
    }

    if (cleaned.length > 1) {
      const merged = (value.slice(0, index) + cleaned).replace(/\D/g, '').slice(0, length);
      onChange(merged);
      inputsRef.current[Math.min(index + cleaned.length, length - 1)]?.focus();
      return;
    }

    updateAt(index, cleaned);
    if (index < length - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index]?.trim() && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (pasted) onChange(pasted);
  };

  return (
    <div className="flex justify-between gap-2" onPaste={handlePaste}>
      {Array.from({ length }).map((_, index) => {
        const filled = Boolean(digits[index]?.trim());

        return (
          <input
            key={index}
            ref={(el) => {
              inputsRef.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            disabled={disabled}
            aria-label={`Digit ${index + 1}`}
            value={digits[index]?.trim() || ''}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event.key)}
            className={cn(
              'h-11 w-full max-w-[2.75rem] rounded-lg border border-input bg-background text-center text-lg font-semibold tabular-nums text-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              filled && 'border-primary/40 bg-primary/5',
              disabled && 'cursor-not-allowed opacity-50',
            )}
          />
        );
      })}
    </div>
  );
}
