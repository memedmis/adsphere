'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

type AccordionContextValue = {
  openItems: string[];
  toggle: (id: string) => void;
  type: 'single' | 'multiple';
};

const AccordionContext = React.createContext<AccordionContextValue | null>(null);

function useAccordion() {
  const ctx = React.useContext(AccordionContext);
  if (!ctx) throw new Error('Accordion components must be used within Accordion');
  return ctx;
}

type AccordionProps = {
  type?: 'single' | 'multiple';
  value?: string[];
  onValueChange?: (value: string[]) => void;
  className?: string;
  children: React.ReactNode;
};

export function Accordion({
  type = 'multiple',
  value,
  onValueChange,
  className,
  children,
}: AccordionProps) {
  const [internal, setInternal] = React.useState<string[]>([]);
  const openItems = value ?? internal;

  const toggle = React.useCallback(
    (id: string) => {
      const next =
        type === 'single'
          ? openItems.includes(id)
            ? []
            : [id]
          : openItems.includes(id)
            ? openItems.filter((item) => item !== id)
            : [...openItems, id];

      if (onValueChange) onValueChange(next);
      else setInternal(next);
    },
    [openItems, onValueChange, type],
  );

  return (
    <AccordionContext.Provider value={{ openItems, toggle, type }}>
      <div className={cn('space-y-1', className)}>{children}</div>
    </AccordionContext.Provider>
  );
}

type AccordionItemProps = {
  value: string;
  className?: string;
  children: React.ReactNode;
};

export function AccordionItem({ value, className, children }: AccordionItemProps) {
  return <div data-accordion-item={value} className={cn('', className)}>{children}</div>;
}

type AccordionTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  itemValue: string;
  showChevron?: boolean;
};

export function AccordionTrigger({
  itemValue,
  showChevron = true,
  className,
  children,
  ...props
}: AccordionTriggerProps) {
  const { openItems, toggle } = useAccordion();
  const open = openItems.includes(itemValue);

  return (
    <button
      type="button"
      aria-expanded={open}
      data-state={open ? 'open' : 'closed'}
      onClick={() => toggle(itemValue)}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
        'text-sidebar-muted hover:bg-sidebar-foreground/[0.04] hover:text-sidebar-foreground',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-accent/30',
        open && 'bg-sidebar-foreground/[0.04] text-sidebar-foreground',
        className,
      )}
      {...props}
    >
      {children}
      {showChevron && (
        <svg
          className={cn(
            'ml-auto h-4 w-4 shrink-0 opacity-60 transition-transform duration-200',
            open && 'rotate-180',
          )}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      )}
    </button>
  );
}

type AccordionContentProps = {
  itemValue: string;
  className?: string;
  children: React.ReactNode;
};

export function AccordionContent({ itemValue, className, children }: AccordionContentProps) {
  const { openItems } = useAccordion();
  const open = openItems.includes(itemValue);

  return (
    <div
      data-state={open ? 'open' : 'closed'}
      className={cn(
        'grid transition-all duration-200 ease-in-out',
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
      )}
    >
      <div className="overflow-hidden">
        <div className={cn('space-y-0.5 pb-1 pt-0.5', className)}>{children}</div>
      </div>
    </div>
  );
}
