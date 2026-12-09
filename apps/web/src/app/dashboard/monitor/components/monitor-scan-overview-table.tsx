'use client';

import { cn } from '@/lib/utils';

export type ScanOverviewRow = {
  area: string;
  status: 'ok' | 'warning' | 'critical';
  statusLabel: string;
  detail?: string;
};

function statusIcon(status: ScanOverviewRow['status']) {
  if (status === 'ok') return '✅';
  if (status === 'critical') return '❌';
  return '⚠️';
}

function statusClass(status: ScanOverviewRow['status']) {
  if (status === 'ok') return 'text-emerald-700 dark:text-emerald-400';
  if (status === 'critical') return 'text-red-700 dark:text-red-400';
  return 'text-amber-800 dark:text-amber-300';
}

type Props = {
  rows: ScanOverviewRow[];
  compact?: boolean;
  className?: string;
};

export function MonitorScanOverviewTable({ rows, compact = false, className }: Props) {
  if (!rows.length) return null;

  return (
    <div className={cn('overflow-hidden rounded-lg border', className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/40 text-left">
            <th className="px-3 py-2 font-medium text-muted-foreground">Alan</th>
            <th className="px-3 py-2 font-medium text-muted-foreground">Durum</th>
            {!compact && <th className="hidden px-3 py-2 font-medium text-muted-foreground sm:table-cell">Detay</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.area} className="border-b last:border-b-0">
              <td className="px-3 py-2 align-top font-medium">{row.area}</td>
              <td className={cn('px-3 py-2 align-top whitespace-nowrap', statusClass(row.status))}>
                {statusIcon(row.status)} {row.statusLabel}
              </td>
              {!compact && (
                <td className="hidden px-3 py-2 align-top text-xs text-muted-foreground sm:table-cell">
                  {row.detail ?? '—'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {compact && (
        <div className="space-y-2 border-t bg-muted/20 p-3 sm:hidden">
          {rows
            .filter((row) => row.status !== 'ok' && row.detail)
            .map((row) => (
              <p key={row.area} className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{row.area}:</span> {row.detail}
              </p>
            ))}
        </div>
      )}
    </div>
  );
}
