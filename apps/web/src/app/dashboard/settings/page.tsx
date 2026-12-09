'use client';

import { Suspense, useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Clock,
  Globe,
  KeyRound,
  Mail,
  Shield,
  ShieldCheck,
  ShieldOff,
  User,
} from 'lucide-react';
import type { AuthUser } from '@adsphere/shared';
import { UserRole } from '@adsphere/shared';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import {
  AccessOverviewCard,
  OrganizationCard,
  PreferencesCard,
  QuickLinksCard,
  RecentSecurityActivity,
  SecurityRecommendations,
  SecurityStatCard,
  SettingsOverview,
} from '@/components/dashboard/settings/settings-parts';
import { OtpInput } from '@/components/auth/auth-ui';
import { EmptyState, PageHeader } from '@/components/dashboard/analytics-page-parts';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrganization } from '@/components/providers/organization-provider';
import { getAccessToken, getStoredUser, setStoredUser } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/hooks/use-translation';
import type { TranslationKey } from '@/lib/i18n';

type SettingsTab = 'account' | 'security';

type SecurityData = {
  activeSessions?: number;
  failedLogins?: number;
  expiredTokens?: number;
  blockedRequests?: number;
  rateLimitEvents?: number;
  ips?: string[];
  countries?: string[];
  browsers?: string[];
  recentFailedLogins?: Array<{ email: string; ipAddress: string; createdAt: string }>;
};

type AuditRow = {
  id: string;
  who: string;
  action: string;
  when: string;
  ip: string | null;
};

function SettingsTabs({
  active,
  onChange,
  tabs,
}: {
  active: SettingsTab;
  onChange: (tab: SettingsTab) => void;
  tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
}) {
  return (
    <div className="flex flex-wrap gap-2 rounded-2xl border bg-muted/30 p-1.5">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors',
              active === tab.id
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-background/60 hover:text-foreground',
            )}
          >
            <Icon className="h-4 w-4" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function roleLabel(role: UserRole | undefined, t: (key: TranslationKey) => string) {
  switch (role) {
    case UserRole.CLIENT:
      return t('teamRoleClient');
    case UserRole.VIEWER:
      return t('teamRoleViewer');
    case UserRole.AGENCY:
    case UserRole.SUPER_ADMIN:
      return t('teamRoleAgency');
    default:
      return role || '—';
  }
}

function AccountTab({
  user,
  loadingProfile,
  code,
  setCode,
  qrCode,
  message,
  error,
  twoFactorEnabled,
  setupMutation,
  enableMutation,
  disableMutation,
  organizationName,
  organizationType,
  integrationCount,
  orgLoading,
  securityData,
  onGoSecurity,
}: {
  user: AuthUser | null;
  loadingProfile: boolean;
  code: string;
  setCode: (value: string) => void;
  qrCode: string;
  message: string;
  error: string;
  twoFactorEnabled: boolean;
  setupMutation: ReturnType<typeof useMutation<unknown, Error, void, unknown>>;
  enableMutation: ReturnType<typeof useMutation<unknown, Error, void, unknown>>;
  disableMutation: ReturnType<typeof useMutation<unknown, Error, void, unknown>>;
  organizationName?: string;
  organizationType?: string;
  integrationCount: number;
  orgLoading?: boolean;
  securityData?: SecurityData | null;
  onGoSecurity: () => void;
}) {
  const { t } = useTranslation();
  const initials = [user?.firstName?.[0], user?.lastName?.[0]].filter(Boolean).join('').toUpperCase() || '?';

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="border-b bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6">
              {loadingProfile ? (
                <div className="flex items-center gap-4">
                  <Skeleton className="h-16 w-16 rounded-2xl" />
                  <div className="space-y-2">
                    <Skeleton className="h-6 w-44" />
                    <Skeleton className="h-4 w-56" />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground shadow-sm">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-xl font-semibold">
                      {user?.firstName} {user?.lastName}
                    </h3>
                    <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge variant="outline">{roleLabel(user?.role, t)}</Badge>
                      <Badge variant={user?.emailVerified ? 'default' : 'muted'}>
                        {user?.emailVerified ? t('emailVerified') : t('emailNotVerified')}
                      </Badge>
                      <Badge variant={twoFactorEnabled ? 'default' : 'muted'}>
                        {twoFactorEnabled ? t('twoFactorEnabled') : t('twoFactorDisabled')}
                      </Badge>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <div className="rounded-xl border bg-muted/15 p-4">
                <p className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" />
                  {t('email')}
                </p>
                <p className="mt-2 text-sm font-medium">{user?.email || '—'}</p>
              </div>
              <div className="rounded-xl border bg-muted/15 p-4">
                <p className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                  <Globe className="h-3.5 w-3.5" />
                  {t('settingsTimezone')}
                </p>
                <p className="mt-2 text-sm font-medium">{user?.timezone || 'Europe/Istanbul'}</p>
              </div>
              <div className="rounded-xl border bg-muted/15 p-4">
                <p className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                  <Shield className="h-3.5 w-3.5" />
                  {t('settingsAccountSecurity')}
                </p>
                <p className="mt-2 text-sm font-medium">
                  {twoFactorEnabled ? t('enabled') : t('disabled')}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/15 p-4">
                <p className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  {t('activeSessions')}
                </p>
                <p className="mt-2 text-sm font-medium">{securityData?.activeSessions ?? 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <SecurityRecommendations user={user} securityData={securityData} onGoSecurity={onGoSecurity} />
          <QuickLinksCard />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <PreferencesCard />
        <OrganizationCard
          organizationName={organizationName}
          organizationType={organizationType}
          integrationCount={integrationCount}
          loading={orgLoading}
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                {t('twoFactor')}
              </CardTitle>
              <CardDescription className="mt-1.5">
                {loadingProfile
                  ? '…'
                  : twoFactorEnabled
                    ? t('twoFactorEnabled')
                    : t('twoFactorDisabled')}
              </CardDescription>
            </div>
            {!loadingProfile && (
              <Badge variant={twoFactorEnabled ? 'default' : 'muted'}>
                {twoFactorEnabled ? t('enabled') : t('disabled')}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <p className="text-sm text-destructive">{error}</p>}
          {message && <p className="text-sm text-green-600 dark:text-green-400">{message}</p>}

          {!loadingProfile && !twoFactorEnabled && !qrCode && (
            <div className="rounded-2xl border border-dashed bg-muted/20 p-5">
              <p className="text-sm leading-relaxed text-muted-foreground">{t('twoFactorSetupHint')}</p>
              <Button className="mt-4" onClick={() => setupMutation.mutate()} disabled={setupMutation.isPending}>
                {t('setup2fa')}
              </Button>
            </div>
          )}

          {!twoFactorEnabled && qrCode && (
            <div className="grid gap-5 rounded-2xl border bg-muted/20 p-5 lg:grid-cols-[auto,1fr]">
              <Image src={qrCode} alt="2FA QR Code" width={200} height={200} unoptimized className="rounded-xl border bg-white" />
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">{t('scanQrHint')}</p>
                <OtpInput value={code} onChange={setCode} disabled={enableMutation.isPending} autoFocus />
                <Button onClick={() => enableMutation.mutate()} disabled={enableMutation.isPending || code.length !== 6}>
                  {t('enable2fa')}
                </Button>
              </div>
            </div>
          )}

          {twoFactorEnabled && (
            <div className="space-y-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5">
              <p className="text-sm text-muted-foreground">{t('twoFactorDisableHint')}</p>
              <OtpInput value={code} onChange={setCode} disabled={disableMutation.isPending} />
              <Button
                variant="destructive"
                onClick={() => disableMutation.mutate()}
                disabled={disableMutation.isPending || code.length !== 6}
              >
                {t('disable2fa')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SecurityTab({
  securityData,
  securityLoading,
  auditItems,
  auditLoading,
}: {
  securityData?: SecurityData | null;
  securityLoading: boolean;
  auditItems: AuditRow[];
  auditLoading: boolean;
}) {
  const { t } = useTranslation();

  if (securityLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!securityData) {
    return <EmptyState message={t('noData')} />;
  }

  const recentFailedLogins = securityData.recentFailedLogins || [];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SecurityStatCard label={t('activeSessions')} value={securityData.activeSessions ?? 0} icon={ShieldCheck} />
        <SecurityStatCard
          label={t('failedLogins')}
          value={securityData.failedLogins ?? 0}
          icon={ShieldOff}
          tone={(securityData.failedLogins ?? 0) > 0 ? 'warning' : 'default'}
        />
        <SecurityStatCard label={t('expiredTokens')} value={securityData.expiredTokens ?? 0} icon={KeyRound} />
        <SecurityStatCard label={t('blockedRequests')} value={securityData.blockedRequests ?? 0} icon={ShieldOff} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <RecentSecurityActivity items={auditItems} loading={auditLoading} />
        <QuickLinksCard />
      </div>

      <AccessOverviewCard data={securityData} />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>{t('recentFailedLogins')}</CardTitle>
              <CardDescription>{t('recentFailedLoginsDescription')}</CardDescription>
            </div>
            <Link
              href="/dashboard/audit"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              {t('settingsViewAudit')}
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {recentFailedLogins.length === 0 ? (
            <div className="p-6">
              <EmptyState message={t('noFailedLogins')} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium">{t('email')}</th>
                    <th className="px-4 py-3 text-left font-medium">{t('ip')}</th>
                    <th className="px-4 py-3 text-left font-medium">{t('when')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentFailedLogins.map((row, index) => (
                    <tr key={`${row.email}-${row.createdAt}-${index}`} className="border-b last:border-0">
                      <td className="px-4 py-3">{row.email}</td>
                      <td className="px-4 py-3 font-mono text-xs">{row.ipAddress || '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {new Date(row.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<DashboardShell><Skeleton className="mx-auto h-96 max-w-5xl w-full" /></DashboardShell>}>
      <SettingsPageContent />
    </Suspense>
  );
}

function SettingsPageContent() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { organizationId, organization, isLoading: orgLoading } = useOrganization();
  const token = getAccessToken();

  const initialTab = searchParams.get('tab') === 'security' ? 'security' : 'account';
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [code, setCode] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    const tab = searchParams.get('tab') === 'security' ? 'security' : 'account';
    setActiveTab(tab);
  }, [searchParams]);

  useEffect(() => {
    const cached = getStoredUser();
    if (cached) setUser(cached);

    if (!token) {
      setLoadingProfile(false);
      return;
    }

    let cancelled = false;
    api
      .me(token)
      .then((profile) => {
        if (cancelled) return;
        setUser(profile);
        setStoredUser(profile);
      })
      .catch(() => {
        // Keep cached user if profile refresh fails
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const securityQuery = useQuery({
    queryKey: ['security-center', organizationId],
    queryFn: () => api.getSecurityCenter(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const auditQuery = useQuery({
    queryKey: ['settings-audit', organizationId],
    queryFn: () => api.getAuditLogs(organizationId, token!, { page: '1' }),
    enabled: Boolean(token && organizationId),
  });

  const securityData = securityQuery.data as SecurityData | undefined;
  const auditPayload = auditQuery.data as { items?: AuditRow[] } | undefined;
  const auditItems = (auditPayload?.items || [])
    .filter((row) => ['LOGIN', 'LOGOUT', 'REGISTER'].includes(row.action))
    .slice(0, 8);

  const syncUser = (next: AuthUser) => {
    setUser(next);
    setStoredUser(next);
  };

  const setupMutation = useMutation({
    mutationFn: () => api.setup2fa(token!),
    onSuccess: (data) => {
      setQrCode(data.qrCode);
      setMessage(t('scanQrHint'));
      setError('');
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Setup failed'),
  });

  const enableMutation = useMutation({
    mutationFn: () => api.enable2fa(code, token!),
    onSuccess: async () => {
      try {
        const profile = await api.me(token!);
        syncUser(profile);
      } catch {
        if (user) syncUser({ ...user, twoFactorEnabled: true });
      }
      setQrCode('');
      setCode('');
      setMessage(t('twoFactorEnabledMsg'));
      setError('');
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Enable failed'),
  });

  const disableMutation = useMutation({
    mutationFn: () => api.disable2fa(code, token!),
    onSuccess: async () => {
      try {
        const profile = await api.me(token!);
        syncUser(profile);
      } catch {
        if (user) syncUser({ ...user, twoFactorEnabled: false });
      }
      setCode('');
      setQrCode('');
      setMessage(t('twoFactorDisabledMsg'));
      setError('');
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Disable failed'),
  });

  const twoFactorEnabled = Boolean(user?.twoFactorEnabled);

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'account', label: t('settingsTabAccount'), icon: User },
    { id: 'security', label: t('settingsTabSecurity'), icon: Shield },
  ];

  const handleTabChange = (tab: SettingsTab) => {
    setActiveTab(tab);
    router.replace(tab === 'security' ? '/dashboard/settings?tab=security' : '/dashboard/settings', {
      scroll: false,
    });
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader title={t('settingsTitle')} subtitle={t('settingsSubtitle')} />

        <SettingsOverview
          user={user}
          securityData={securityData}
          loading={loadingProfile || securityQuery.isLoading}
          twoFactorEnabled={twoFactorEnabled}
        />

        <SettingsTabs active={activeTab} onChange={handleTabChange} tabs={tabs} />

        {activeTab === 'account' ? (
          <AccountTab
            user={user}
            loadingProfile={loadingProfile}
            code={code}
            setCode={setCode}
            qrCode={qrCode}
            message={message}
            error={error}
            twoFactorEnabled={twoFactorEnabled}
            setupMutation={setupMutation}
            enableMutation={enableMutation}
            disableMutation={disableMutation}
            organizationName={organization?.name}
            organizationType={organization?.type}
            integrationCount={organization?.connectedAccounts?.length ?? 0}
            orgLoading={orgLoading}
            securityData={securityData}
            onGoSecurity={() => handleTabChange('security')}
          />
        ) : (
          <SecurityTab
            securityData={securityData}
            securityLoading={securityQuery.isLoading}
            auditItems={auditItems}
            auditLoading={auditQuery.isLoading}
          />
        )}
      </div>
    </DashboardShell>
  );
}
