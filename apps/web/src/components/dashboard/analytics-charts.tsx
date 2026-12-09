'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

export function ApexChart(props: React.ComponentProps<typeof Chart>) {
  return <Chart {...props} />;
}

export function ChartSkeleton({ height = 320 }: { height?: number }) {
  return <Skeleton className="w-full" style={{ height }} />;
}

export function formatChartAxisDate(timestamp: number, mode: '24h' | '7d' | '30d'): string {
  const d = new Date(timestamp);
  if (mode === '24h') {
    return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

export function formatChartTooltipDate(timestamp: number, mode: '24h' | '7d' | '30d'): string {
  const d = new Date(timestamp);
  if (mode === '24h') {
    return d.toLocaleString('tr-TR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function FunnelChart({
  stages,
}: {
  stages: Array<{ name: string; value: number; percentOfTop: number; dropOffRate: number }>;
}) {
  const max = stages[0]?.value || 1;
  return (
    <div className="space-y-3">
      {stages.map((stage) => (
        <div key={stage.name} className="space-y-1">
          <div className="flex justify-between text-sm">
            <span className="font-medium">{stage.name}</span>
            <span className="text-muted-foreground">
              {stage.value.toLocaleString('tr-TR')} · %{stage.percentOfTop.toFixed(1)}
              {stage.dropOffRate > 0 && ` · -%${stage.dropOffRate.toFixed(1)}`}
            </span>
          </div>
          <div className="h-3 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${Math.max((stage.value / max) * 100, 2)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HealthBadge({ status }: { status: 'green' | 'yellow' | 'red' }) {
  const colors = {
    green: 'bg-emerald-500',
    yellow: 'bg-amber-500',
    red: 'bg-red-500',
  };
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${colors[status]}`} />;
}
