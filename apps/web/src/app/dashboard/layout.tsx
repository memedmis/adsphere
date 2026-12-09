'use client';

import { DashboardShellProvider } from '@/components/dashboard/shell-context';
import { DashboardShellLayout } from '@/components/dashboard/dashboard-shell-layout';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShellProvider>
      <DashboardShellLayout>{children}</DashboardShellLayout>
    </DashboardShellProvider>
  );
}
