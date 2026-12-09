'use client';

import { useInDashboardShell } from '@/components/dashboard/shell-context';
import { DashboardShellLayout } from '@/components/dashboard/dashboard-shell-layout';

/** Wraps page content. No-op when dashboard layout already provides the shell. */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const inShell = useInDashboardShell();
  if (inShell) return <>{children}</>;
  return <DashboardShellLayout>{children}</DashboardShellLayout>;
}
