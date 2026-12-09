'use client';

import dynamic from 'next/dynamic';
import { useTheme } from 'next-themes';
import { Skeleton } from '@/components/ui/skeleton';

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

interface SpendChartProps {
  categories: string[];
  spend: number[];
  clicks: number[];
}

export function SpendChart({ categories, spend, clicks }: SpendChartProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  if (!categories.length) {
    return <p className="text-sm text-muted-foreground">No chart data available yet.</p>;
  }

  return (
    <Chart
      type="area"
      height={320}
      series={[
        { name: 'Spend', data: spend },
        { name: 'Clicks', data: clicks },
      ]}
      options={{
        chart: { toolbar: { show: false }, background: 'transparent' },
        dataLabels: { enabled: false },
        stroke: { curve: 'smooth', width: 2 },
        fill: {
          type: 'gradient',
          gradient: { opacityFrom: 0.35, opacityTo: 0.05 },
        },
        grid: {
          borderColor: isDark ? 'hsl(217 33% 18%)' : 'hsl(220 13% 88%)',
          strokeDashArray: 4,
        },
        xaxis: {
          categories,
          labels: { style: { colors: isDark ? '#94a3b8' : '#64748b' } },
        },
        yaxis: [
          { title: { text: 'Spend', style: { color: isDark ? '#94a3b8' : '#64748b' } } },
          { opposite: true, title: { text: 'Clicks', style: { color: isDark ? '#94a3b8' : '#64748b' } } },
        ],
        legend: { labels: { colors: isDark ? '#cbd5e1' : '#475569' } },
        theme: { mode: isDark ? 'dark' : 'light' },
        colors: ['hsl(221, 39%, 42%)', 'hsl(158, 35%, 38%)'],
      }}
    />
  );
}

export function ChartSkeleton() {
  return <Skeleton className="h-[320px] w-full" />;
}
