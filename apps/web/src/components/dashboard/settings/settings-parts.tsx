'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  Languages,
  Monitor,
  Moon,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Webhook,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import type { AuthUser } from '@adsphere/shared';
import { EmptyState } from '@/components/dashboard/analytics-page-parts';
import { MetricCard } from '@/components/dashboard/metric-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/hooks/use-translation';
import type { TranslationKey } from '@/lib/i18n';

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

export function computeSecurityScore(user: AuthUser | null, data?: SecurityData | null) {
  let score = 100;
  if (!user?.twoFactorEnabled) score -= 30;
  if (!user?.emailVerified) score -= 15;
  const failed = data?.failedLogins ?? 0;
  score -= Math.min(failed * 4, 20);
  if ((data?.expiredTokens ?? 0) > 5) score -= 5;
  return Math.max(0, Math.min(100, score));
}

function scoreLabel(score: number, t: (key: TranslationKey) => string) {
  if (score >= 80) return t('settingsSecurityScoreGood');
  if (score >= 55) return t('settingsSecurityScoreFair');
  return t('settingsSecurityScorePoor');
}

function scoreAccent(score: number): 'chart-3' | 'chart-5' | 'muted' {
  if (score >= 80) return 'chart-3';
  if (score >= 55) return 'chart-5';
  return 'chart-5';
}

export function SettingsOverview({
  user,
  securityData,
  loading,
  twoFactorEnabled,
}: {
  user: AuthUser | null;
  securityData?: SecurityData | null;
  loading?: boolean;
  twoFactorEnabled: boolean;
}) {
  const { t } = useTranslation();
  const score = computeSecurityScore(user, securityData);

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        title={t('settingsSecurityScoreLabel')}
        value={loading ? '—' : `${score}/100`}
        subtitle={loading ? undefined : scoreLabel(score, t)}
        icon={ShieldCheck}
        accent={loading ? 'muted' : scoreAccent(score)}
        loading={loading}
      />
      <MetricCard
        title={t('twoFactor')}
        value={loading ? '—' : twoFactorEnabled ? t('enabled') : t('disabled')}
        subtitle={twoFactorEnabled ? t('twoFactorEnabled') : t('twoFactorDisabled')}
        icon={Shield}
        accent={twoFactorEnabled ? 'chart-3' : 'chart-5'}
        loading={loading}
      />
      <MetricCard
        title={t('activeSessions')}
        value={loading ? '—' : String(securityData?.activeSessions ?? 0)}
        subtitle={t('settingsActiveSessionsHint')}
        icon={Monitor}
        accent="primary"
        loading={loading}
      />
      <MetricCard
        title={t('failedLogins')}
        value={loading ? '—' : String(securityData?.failedLogins ?? 0)}
        subtitle={t('settingsFailedLoginsHint')}
        icon={AlertTriangle}
        accent={(securityData?.failedLogins ?? 0) > 0 ? 'chart-5' : 'muted'}
        loading={loading}
      />
    </div>
  );
}

export function PreferencesCard() {
  const { t, locale, setLocale } = useTranslation();
  const { theme, setTheme } = useTheme();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Languages className="h-5 w-5 text-primary" />
          {t('settingsPreferences')}
        </CardTitle>
        <CardDescription>{t('settingsPreferencesDescription')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4">
          <div>
            <p className="text-sm font-medium">{t('settingsLanguage')}</p>
            <p className="text-xs text-muted-foreground">{t('settingsLanguageHint')}</p>
          </div>
          <div className="flex gap-1 rounded-lg bg-muted/60 p-1">
            {(['tr', 'en'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setLocale(value)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  locale === value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {value.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4">
          <div>
            <p className="text-sm font-medium">{t('settingsTheme')}</p>
            <p className="text-xs text-muted-foreground">{t('settingsThemeHint')}</p>
          </div>
          <div className="flex gap-1 rounded-lg bg-muted/60 p-1">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                theme === 'light' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              {t('settingsThemeLight')}
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                theme === 'dark' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Moon className="h-3.5 w-3.5" />
              {t('settingsThemeDark')}
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function OrganizationCard({
  organizationName,
  organizationType,
  integrationCount,
  loading,
}: {
  organizationName?: string;
  organizationType?: string;
  integrationCount: number;
  loading?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" />
          {t('settingsOrganization')}
        </CardTitle>
        <CardDescription>{t('settingsOrganizationDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-28" />
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{t('settingsCurrentOrg')}</p>
              <p className="mt-1 text-lg font-semibold">{organizationName || '—'}</p>
              {organizationType ? (
                <Badge variant="outline" className="mt-2">
                  {organizationType}
                </Badge>
              ) : null}
            </div>
            <div className="rounded-xl border bg-muted/20 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{t('settingsConnectedIntegrations')}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{integrationCount}</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SecurityRecommendations({
  user,
  securityData,
  onGoSecurity,
}: {
  user: AuthUser | null;
  securityData?: SecurityData | null;
  onGoSecurity?: () => void;
}) {
  const { t } = useTranslation();

  const items = [
    !user?.twoFactorEnabled && {
      id: '2fa',
      label: t('settingsRecEnable2fa'),
      done: false,
    },
    !user?.emailVerified && {
      id: 'email',
      label: t('settingsRecVerifyEmail'),
      done: false,
    },
    (securityData?.failedLogins ?? 0) > 0 && {
      id: 'failed',
      label: t('settingsRecReviewFailedLogins'),
      done: false,
    },
  ].filter(Boolean) as Array<{ id: string; label: string; done: boolean }>;

  const openCount = items.length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{t('settingsSecurityRecommendations')}</CardTitle>
            <CardDescription>{t('settingsSecurityRecommendationsDescription')}</CardDescription>
          </div>
          {openCount > 0 ? (
            <Badge variant="muted">{openCount}</Badge>
          ) : (
            <Badge>{t('settingsAllGood')}</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {openCount === 0 ? (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <p className="text-sm leading-relaxed">{t('settingsAllGood')}</p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-sm leading-relaxed">{item.label}</p>
            </div>
          ))
        )}

        {onGoSecurity && openCount > 0 && (
          <Button variant="outline" className="w-full" onClick={onGoSecurity}>
            {t('settingsGoToSecurity')}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function RecentSecurityActivity({
  items,
  loading,
}: {
  items: AuditRow[];
  loading?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settingsRecentActivity')}</CardTitle>
        <CardDescription>{t('settingsRecentActivityDescription')}</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="space-y-3 p-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState message={t('noAuditLogs')} />
          </div>
        ) : (
          <div className="divide-y">
            {items.map((row) => (
              <div key={row.id} className="flex items-start justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{row.who}</p>
                  <p className="text-xs text-muted-foreground">{row.action}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs whitespace-nowrap text-muted-foreground">
                    {new Date(row.when).toLocaleString()}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">{row.ip || '—'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function QuickLinksCard() {
  const { t } = useTranslation();

  const links = [
    { href: '/dashboard/audit', icon: ScrollText, label: t('settingsViewAudit'), description: t('auditSubtitle') },
    { href: '/dashboard/webhooks', icon: Webhook, label: t('settingsViewWebhooks'), description: t('settingsWebhooksHint') },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('settingsQuickLinks')}</CardTitle>
        <CardDescription>{t('settingsQuickLinksDescription')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className="group flex items-start gap-3 rounded-xl border bg-muted/15 p-4 transition-colors hover:border-primary/30 hover:bg-primary/5"
            >
              <div className="rounded-lg bg-primary/10 p-2 text-primary">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium group-hover:text-primary">{link.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{link.description}</p>
              </div>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function TagList({ items, emptyLabel }: { items?: string[]; emptyLabel: string }) {
  const values = (items || []).filter(Boolean);
  if (values.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((item) => (
        <Badge key={item} variant="muted" className="font-normal">
          {item}
        </Badge>
      ))}
    </div>
  );
}

export function SecurityStatCard({
  label,
  value,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'default' | 'warning' | 'danger';
}) {
  const toneClass =
    tone === 'warning'
      ? 'text-amber-600 dark:text-amber-400'
      : tone === 'danger'
        ? 'text-destructive'
        : 'text-primary';

  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
        </div>
        <div className={cn('rounded-lg bg-muted p-2', toneClass)}>
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}

export function AccessOverviewCard({ data }: { data: SecurityData }) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('accessOverview')}</CardTitle>
        <CardDescription>{t('accessOverviewDescription')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-3">
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Globe className="h-4 w-4 text-muted-foreground" />
            {t('ipAddresses')}
          </p>
          <TagList items={data.ips} emptyLabel={t('noData')} />
        </div>
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Globe className="h-4 w-4 text-muted-foreground" />
            {t('countries')}
          </p>
          <TagList items={data.countries} emptyLabel={t('noData')} />
        </div>
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Monitor className="h-4 w-4 text-muted-foreground" />
            {t('browsers')}
          </p>
          <TagList items={data.browsers} emptyLabel={t('noData')} />
        </div>
      </CardContent>
    </Card>
  );
}
