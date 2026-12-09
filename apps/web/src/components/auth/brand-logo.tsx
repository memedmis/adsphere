'use client';

import { BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/hooks/use-translation';

export function BrandLogo({
  size = 'md',
  showSlogan = true,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  showSlogan?: boolean;
  slogan?: string;
  className?: string;
}) {
  const { t } = useTranslation();

  const iconSizes = {
    sm: 'h-7 w-7 rounded-md',
    md: 'h-8 w-8 rounded-lg',
    lg: 'h-10 w-10 rounded-lg',
  };

  const titleSizes = {
    sm: 'text-sm',
    md: 'text-[15px]',
    lg: 'text-lg',
  };

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'flex shrink-0 items-center justify-center bg-primary text-primary-foreground shadow-sm',
          iconSizes[size],
        )}
      >
        <BarChart3 className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} />
      </div>
      <div className="min-w-0">
        <span className={cn('block font-bold leading-none tracking-tight text-foreground', titleSizes[size])}>
          {t('appName')}
        </span>
        {showSlogan && (
          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{t('appTagline')}</span>
        )}
      </div>
    </div>
  );
}
