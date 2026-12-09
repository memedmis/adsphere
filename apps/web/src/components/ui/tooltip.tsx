'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

type TooltipProps = {
  content: string;
  side?: 'right' | 'top' | 'bottom';
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
};

export function Tooltip({
  content,
  side = 'right',
  children,
  className,
  disabled = false,
}: TooltipProps) {
  if (disabled || !content) {
    return <>{children}</>;
  }

  const sideClasses = {
    right: 'left-full top-1/2 ml-2 -translate-y-1/2',
    top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
    bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
  };

  return (
    <div className={cn('group/tooltip relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-[60] whitespace-nowrap rounded-md',
          'border border-sidebar-border bg-sidebar px-2.5 py-1.5 text-xs font-medium text-sidebar-foreground shadow-lg',
          'opacity-0 transition-opacity duration-150 group-hover/tooltip:opacity-100',
          sideClasses[side],
        )}
      >
        {content}
      </span>
    </div>
  );
}
