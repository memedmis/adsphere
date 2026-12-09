'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DashboardSidebar, getSidebarWidth } from '@/components/dashboard/dashboard-sidebar';
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  isAuthenticated,
} from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useLocale } from '@/components/providers/locale-provider';
import { useOrganization } from '@/components/providers/organization-provider';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const GlobalSearch = dynamic(
  () => import('@/components/dashboard/global-search').then((m) => m.GlobalSearch),
  { ssr: false, loading: () => <div className="hidden sm:block h-9 flex-1 max-w-xl" /> },
);

function OrganizationSwitcher() {
  const { organizations, organizationId, setOrganizationId, isLoading } = useOrganization();
  if (isLoading) return <Skeleton className="h-9 w-40 hidden sm:block" />;
  if (!organizations.length) return null;

  return (
    <select
      value={organizationId}
      onChange={(e) => setOrganizationId(e.target.value)}
      className="hidden sm:block h-9 max-w-[180px] truncate rounded-lg border border-input bg-background px-3 text-sm shadow-sm"
      aria-label="Organizasyon"
    >
      {organizations.map((org) => (
        <option key={org.id} value={org.id}>
          {org.name}
        </option>
      ))}
    </select>
  );
}

export function DashboardShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale, setLocale } = useLocale();
  const { organizationId } = useOrganization();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [userName, setUserName] = useState<string | undefined>();
  const token = getAccessToken();

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: () => api.health(),
    staleTime: 60_000,
  });

  const demoDataEnabled = healthQuery.data?.demoDataEnabled === true;

  useEffect(() => {
    const isPublicDocPage = pathname === '/dashboard/bilgi' || pathname === '/bilgi';
    if (!isAuthenticated() && !isPublicDocPage) {
      window.location.href = '/auth/login';
      return;
    }
    const user = getStoredUser();
    setUserName(user ? `${user.firstName} ${user.lastName}` : 'Kullanıcı');
    setAuthed(true);
    setSidebarOpen(false);
  }, [pathname]);

  async function handleLogout() {
    const refreshToken = getRefreshToken();
    if (token && refreshToken) {
      try {
        await api.logout(refreshToken, token);
      } catch {
        // ignore
      }
    }
    clearAuthSession();
    window.location.href = '/auth/login';
  }

  const sidebarPadding = getSidebarWidth(sidebarCollapsed);

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Skeleton className="h-8 w-48" />
      </div>
    );
  }

  const isDashboardHome = pathname === '/dashboard';

  return (
    <div className="min-h-screen overflow-x-hidden bg-canvas dashboard-canvas">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Menüyü kapat"
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <DashboardSidebar
        locale={locale}
        onLocaleToggle={() => setLocale(locale === 'en' ? 'tr' : 'en')}
        onLogout={handleLogout}
        onCloseMobile={() => setSidebarOpen(false)}
        onCollapsedChange={setSidebarCollapsed}
        userName={userName}
        appTagline={t(locale, 'appTagline')}
        signOutLabel={t(locale, 'signOut')}
        mobileOpen={sidebarOpen}
      />

      <div
        className={cn(
          'flex min-h-screen min-w-0 flex-col overflow-x-hidden transition-[padding] duration-200',
          sidebarPadding,
        )}
      >
        <header className="sticky top-0 z-30 flex h-16 min-w-0 items-center gap-3 border-b border-border/80 bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Menüyü aç"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <OrganizationSwitcher />
          <GlobalSearch organizationId={organizationId} />
        </header>

        <main
          className={cn(
            'w-full min-w-0 max-w-full flex-1 overflow-x-hidden',
            isDashboardHome ? 'p-3 sm:p-4 lg:p-5' : 'px-4 py-6 sm:px-6 lg:px-8',
          )}
        >
          {demoDataEnabled && (
            <div className="mb-4 rounded-lg border border-warning/25 bg-warning/[0.08] px-4 py-2.5 text-sm text-foreground dark:border-warning/20 dark:bg-warning/[0.1]">
              {t(locale, 'demoDataBanner')}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
