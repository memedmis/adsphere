'use client';

import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export type ConnectionStatus = 'connected' | 'setup_required' | 'not_connected';

export function ConnectionStatusBadge({
  status,
  connectedLabel,
  setupRequiredLabel,
  notConnectedLabel,
  size = 'default',
}: {
  status: ConnectionStatus;
  connectedLabel: string;
  setupRequiredLabel: string;
  notConnectedLabel: string;
  size?: 'default' | 'large';
}) {
  const config =
    status === 'connected'
      ? { dot: 'bg-emerald-500', label: connectedLabel, variant: 'success' as const }
      : status === 'setup_required'
        ? { dot: 'bg-amber-500', label: setupRequiredLabel, variant: 'warning' as const }
        : { dot: 'bg-red-500', label: notConnectedLabel, variant: 'muted' as const };

  return (
    <Badge
      variant={config.variant}
      className={cn(
        'shrink-0 inline-flex items-center gap-2',
        size === 'large' && 'text-sm px-3 py-1.5',
      )}
    >
      <span className={cn('h-2.5 w-2.5 rounded-full', config.dot)} aria-hidden />
      {config.label}
    </Badge>
  );
}

export function SetupProgress({
  title,
  percent,
  completeLabel,
  steps,
}: {
  title: string;
  percent: number;
  completeLabel: string;
  steps: Array<{ label: string; done: boolean }>;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const allDone = steps.every((s) => s.done);

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-card space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">{title}</p>
          {allDone && <p className="text-sm text-emerald-600 mt-0.5">{completeLabel}</p>}
        </div>
        <p className="text-2xl font-bold tabular-nums text-primary">{clamped}%</p>
      </div>
      <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((step) => (
          <li
            key={step.label}
            className={cn(
              'flex items-center gap-2.5 text-sm rounded-lg px-3 py-2',
              step.done ? 'text-emerald-700 bg-emerald-50/80 dark:text-emerald-300 dark:bg-emerald-950/30' : 'text-muted-foreground bg-muted/30',
            )}
          >
            <span
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs',
                step.done ? 'bg-emerald-500 text-white' : 'border border-muted-foreground/30',
              )}
            >
              {step.done ? <Check className="h-3 w-3" /> : '○'}
            </span>
            {step.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GoogleServiceStatusRow({
  label,
  connected,
  accountName,
  connectedLabel,
  pendingLabel,
}: {
  label: string;
  connected: boolean;
  accountName?: string | null;
  connectedLabel: string;
  pendingLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 border-b last:border-b-0">
      <span className="text-sm font-medium">{label}</span>
      <div className="text-right min-w-0">
        {connected ? (
          <>
            <span className="text-xs font-medium text-emerald-600">{connectedLabel}</span>
            {accountName && (
              <p className="text-xs text-muted-foreground truncate max-w-[200px]">{accountName}</p>
            )}
          </>
        ) : (
          <span className="text-xs text-muted-foreground">{pendingLabel}</span>
        )}
      </div>
    </div>
  );
}

export function IntegrationSelectField({
  label,
  value,
  onChange,
  options,
  disabled,
  placeholder,
  linked,
  linkedLabel,
  connectedValue,
  connectedName,
  changeAccountLabel,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  disabled?: boolean;
  placeholder: string;
  linked?: boolean;
  linkedLabel?: string;
  connectedValue?: string;
  connectedName?: string;
  changeAccountLabel?: string;
  cancelChangeLabel?: string;
}) {
  const [editing, setEditing] = useState(false);
  const showConnected = linked && !editing && Boolean(connectedName || connectedValue);

  if (showConnected) {
    return (
      <div className="space-y-2">
        <label className="text-sm font-medium">{label}</label>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30 px-3 py-3">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {linkedLabel || changeAccountLabel}
          </p>
          <p className="text-sm font-medium mt-0.5 truncate">{connectedName || connectedValue}</p>
        </div>
        <button
          type="button"
          className="text-xs font-medium text-primary hover:underline"
          onClick={() => setEditing(true)}
        >
          {changeAccountLabel}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">{label}</label>
      <select
        className="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-50"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {linked && editing && cancelChangeLabel && (
        <button
          type="button"
          className="text-xs text-muted-foreground hover:underline"
          onClick={() => {
            setEditing(false);
            onChange('');
          }}
        >
          {cancelChangeLabel}
        </button>
      )}
    </div>
  );
}

export function MessageBanner({
  type,
  children,
}: {
  type: 'success' | 'error' | 'info';
  children: React.ReactNode;
}) {
  const styles =
    type === 'success'
      ? 'text-emerald-800 border-emerald-200 bg-emerald-50/70 dark:text-emerald-200 dark:border-emerald-900 dark:bg-emerald-950/30'
      : type === 'error'
        ? 'text-red-800 border-red-200 bg-red-50/70 dark:text-red-200 dark:border-red-900 dark:bg-red-950/30'
        : 'text-foreground border-border bg-muted/40';

  return <div className={cn('text-sm rounded-lg border p-3', styles)}>{children}</div>;
}

export function CollapsibleBlock({
  title,
  description,
  defaultOpen = false,
  children,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-2xl border overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-muted/40 transition-colors"
      >
        <div>
          <p className="text-sm font-semibold">{title}</p>
          {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
        </div>
        {open ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </button>
      {open && <div className="border-t px-5 py-5 space-y-4 bg-muted/10">{children}</div>}
    </div>
  );
}

export function AccountLinkRow({
  title,
  subtitle,
  linked,
  linkedLabel,
  action,
}: {
  title: string;
  subtitle?: string;
  linked: boolean;
  linkedLabel: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border bg-background/80 p-4">
      <div className="min-w-0">
        <p className="font-medium text-sm truncate">{title}</p>
        {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {linked && <span className="text-xs font-medium text-emerald-600">{linkedLabel}</span>}
        {action}
      </div>
    </div>
  );
}

export function StepList({
  steps,
}: {
  steps: Array<{ label: string; detail?: string; done: boolean; pending?: boolean }>;
}) {
  return (
    <ol className="space-y-3">
      {steps.map((step, index) => (
        <li key={index} className="flex gap-3 text-sm">
          <span
            className={cn(
              'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
              step.done
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : step.pending
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                  : 'bg-muted text-muted-foreground',
            )}
          >
            {index + 1}
          </span>
          <div>
            <p className="font-medium">{step.label}</p>
            {step.detail && <p className="text-xs text-muted-foreground mt-0.5">{step.detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
