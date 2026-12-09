'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { DashboardHero, PageShell } from '@/components/dashboard/page-shell';
import {
  AccountLinkRow,
  CollapsibleBlock,
  ConnectionStatusBadge,
  GoogleServiceStatusRow,
  IntegrationSelectField,
  MessageBanner,
  SetupProgress,
  type ConnectionStatus,
} from '@/components/dashboard/integrations/integrations-ui';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { getAccessToken } from '@/lib/auth-storage';
import { api } from '@/lib/api';
import { useTranslation } from '@/hooks/use-translation';
import { getQueryError, mapIntegrationError } from '@/lib/integration-error-messages';
import { getSyncableLinkedAccounts } from '@/lib/connection-status';
import { listGoogleAdsAccounts } from '@/lib/demo-accounts';

type ConnectedAccount = {
  id: string;
  provider: string;
  accountName: string | null;
  externalAccountId?: string;
  metadata?: { type?: string; propertyId?: string; siteUrl?: string };
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
};

function normalizeCustomerId(id: string) {
  return id.replace(/-/g, '');
}

function isGoogleOAuthAccount(account: ConnectedAccount) {
  return account.provider === 'GOOGLE_ADS' && account.metadata?.type === 'oauth_credentials';
}

function isLinkedIntegrationAccount(account: ConnectedAccount) {
  return !isGoogleOAuthAccount(account);
}

const GCP_API_LINKS = [
  {
    id: 'ads',
    labelKey: 'gcpSetupAds' as const,
    url: 'https://console.cloud.google.com/apis/library/googleads.googleapis.com',
    disabledMarkers: [
      'googleads.googleapis.com',
      'Google Ads API Cloud projenizde etkin değil',
      'Google Ads API has not been used',
    ],
  },
  {
    id: 'analyticsAdmin',
    labelKey: 'gcpSetupAnalyticsAdmin' as const,
    url: 'https://console.cloud.google.com/apis/library/analyticsadmin.googleapis.com',
    disabledMarkers: ['analyticsadmin.googleapis.com', 'Analytics Admin API etkin değil'],
  },
  {
    id: 'analyticsData',
    labelKey: 'gcpSetupAnalyticsData' as const,
    url: 'https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com',
    disabledMarkers: ['analyticsdata.googleapis.com', 'Analytics Data API etkin değil'],
  },
  {
    id: 'searchConsole',
    labelKey: 'gcpSetupSearchConsole' as const,
    url: 'https://console.cloud.google.com/apis/library/searchconsole.googleapis.com',
    disabledMarkers: ['searchconsole.googleapis.com', 'Search Console API etkin değil'],
  },
] as const;

type GcpApiStatus = 'loading' | 'enabled' | 'disabled';

function getGcpApiStatus(
  query: { isLoading: boolean; isFetching: boolean; isSuccess: boolean; error: unknown },
  disabledMarkers: readonly string[],
): GcpApiStatus {
  if (query.isLoading || query.isFetching) return 'loading';
  if (query.isSuccess) return 'enabled';
  const message = getQueryError(query.error) || '';
  if (!message) return 'disabled';
  if (disabledMarkers.some((marker) => message.includes(marker))) return 'disabled';
  return 'enabled';
}

function providerLabel(provider: string, t: (key: import('@/lib/i18n').TranslationKey) => string) {
  switch (provider) {
    case 'GOOGLE_ADS':
      return t('googleAdsLabel');
    case 'GA4':
      return t('googleGa4Label');
    case 'SEARCH_CONSOLE':
      return t('googleGscLabel');
    case 'META_ADS':
      return t('metaAds');
    case 'CLARITY':
      return t('clarity');
    case 'YANDEX_METRICA':
      return t('yandexMetrica');
    default:
      return provider;
  }
}

function firstSyncStorageKey(orgId: string) {
  return `adsphere-first-sync-${orgId}`;
}

export default function IntegrationsPage() {
  const { t } = useTranslation();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const [selectedOrg, setSelectedOrg] = useState('');
  const [linkMessage, setLinkMessage] = useState('');
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [metaAccountId, setMetaAccountId] = useState('');
  const [metaToken, setMetaToken] = useState('');
  const [clarityProjectId, setClarityProjectId] = useState('');
  const [clarityToken, setClarityToken] = useState('');
  const [clarityName, setClarityName] = useState('');
  const [metricaCounterId, setMetricaCounterId] = useState('');
  const [metricaToken, setMetricaToken] = useState('');
  const [metricaName, setMetricaName] = useState('');
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [technicalError, setTechnicalError] = useState<string | null>(null);
  const [selectedAdsId, setSelectedAdsId] = useState('');
  const [selectedGa4Id, setSelectedGa4Id] = useState('');
  const [selectedGscUrl, setSelectedGscUrl] = useState('');
  const [firstSyncDone, setFirstSyncDone] = useState(false);
  const [maintenanceRunning, setMaintenanceRunning] = useState<string | null>(null);

  const orgsQuery = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.getOrganizations(token!),
    enabled: Boolean(token),
  });

  const organizationId = selectedOrg || orgsQuery.data?.[0]?.id || '';
  const currentOrgName =
    orgsQuery.data?.find((o) => o.id === organizationId)?.name || '';

  useEffect(() => {
    if (!organizationId) return;
    setFirstSyncDone(localStorage.getItem(firstSyncStorageKey(organizationId)) === '1');
  }, [organizationId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('googleLinked') !== '1') return;
    setLinkMessage(t('googleLinkSuccess'));
    queryClient.invalidateQueries({ queryKey: ['organizations'] });
    window.history.replaceState({}, '', '/dashboard/integrations');
  }, [queryClient, t]);

  const startGoogleLink = async () => {
    if (!token || !organizationId) return;
    setLinkingGoogle(true);
    try {
      const { url } = await api.getGoogleLinkUrl(organizationId, token);
      window.location.href = url;
    } catch (error) {
      const raw = error instanceof Error ? error.message : t('googleLinkError');
      setTechnicalError(raw);
      setLinkMessage(t(mapIntegrationError(raw).messageKey));
    } finally {
      setLinkingGoogle(false);
    }
  };

  const connectedAccounts: ConnectedAccount[] =
    orgsQuery.data?.find((o) => o.id === organizationId)?.connectedAccounts || [];

  const googleOAuthAccount = connectedAccounts.find(isGoogleOAuthAccount);
  const linkedAccounts = connectedAccounts.filter(isLinkedIntegrationAccount);
  const isGoogleConnected = Boolean(googleOAuthAccount);

  const customersQuery = useQuery({
    queryKey: ['google-customers', organizationId],
    queryFn: () => api.listGoogleCustomers(organizationId, token!),
    enabled: Boolean(token && organizationId && isGoogleConnected),
  });

  const ga4Query = useQuery({
    queryKey: ['ga4-properties', organizationId],
    queryFn: () => api.listGa4Properties(organizationId, token!),
    enabled: Boolean(token && organizationId && isGoogleConnected),
  });

  const gscQuery = useQuery({
    queryKey: ['gsc-sites', organizationId],
    queryFn: () => api.listSearchConsoleSites(organizationId, token!),
    enabled: Boolean(token && organizationId && isGoogleConnected),
  });

  const clarityEnvQuery = useQuery({
    queryKey: ['clarity-env', organizationId],
    queryFn: () => api.getClarityEnvSetup(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const metricaEnvQuery = useQuery({
    queryKey: ['metrica-env', organizationId],
    queryFn: () => api.getMetricaEnvSetup(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  const emailInboxQuery = useQuery({
    queryKey: ['email-inbox-setup', organizationId],
    queryFn: () => api.getEmailIngestionSetup(organizationId, token!),
    enabled: Boolean(token && organizationId),
  });

  useEffect(() => {
    if (!clarityEnvQuery.data?.envConfigured) return;
    if (!clarityProjectId && clarityEnvQuery.data.projectId) {
      setClarityProjectId(clarityEnvQuery.data.projectId);
    }
    if (!clarityName && clarityEnvQuery.data.projectName) {
      setClarityName(clarityEnvQuery.data.projectName);
    }
  }, [clarityEnvQuery.data, clarityName, clarityProjectId]);

  useEffect(() => {
    if (!metricaEnvQuery.data?.envConfigured) return;
    if (!metricaCounterId && metricaEnvQuery.data.counterId) {
      setMetricaCounterId(metricaEnvQuery.data.counterId);
    }
    if (!metricaName && metricaEnvQuery.data.counterName) {
      setMetricaName(metricaEnvQuery.data.counterName);
    }
  }, [metricaEnvQuery.data, metricaName, metricaCounterId]);

  const clarityLinkedAccounts = linkedAccounts.filter((a) => a.provider === 'CLARITY');
  const clarityIsConnected = clarityLinkedAccounts.length > 0;
  const metricaLinkedAccounts = linkedAccounts.filter((a) => a.provider === 'YANDEX_METRICA');
  const metricaIsConnected = metricaLinkedAccounts.length > 0;

  const gcpApiStatuses: Record<(typeof GCP_API_LINKS)[number]['id'], GcpApiStatus> = {
    ads: getGcpApiStatus(customersQuery, GCP_API_LINKS[0].disabledMarkers),
    analyticsAdmin: getGcpApiStatus(ga4Query, GCP_API_LINKS[1].disabledMarkers),
    analyticsData:
      getGcpApiStatus(ga4Query, GCP_API_LINKS[1].disabledMarkers) === 'disabled'
        ? 'disabled'
        : getGcpApiStatus(ga4Query, GCP_API_LINKS[2].disabledMarkers),
    searchConsole: getGcpApiStatus(gscQuery, GCP_API_LINKS[3].disabledMarkers),
  };

  const invalidateOrgData = () => {
    queryClient.invalidateQueries({ queryKey: ['organizations'] });
    queryClient.invalidateQueries({ queryKey: ['google-customers', organizationId] });
    queryClient.invalidateQueries({ queryKey: ['ga4-properties', organizationId] });
    queryClient.invalidateQueries({ queryKey: ['gsc-sites', organizationId] });
    queryClient.invalidateQueries({ queryKey: ['clarity-env', organizationId] });
    queryClient.invalidateQueries({ queryKey: ['metrica-env', organizationId] });
    queryClient.invalidateQueries({ queryKey: ['email-inbox-setup', organizationId] });
  };

  const markFirstSyncDone = () => {
    if (!organizationId) return;
    localStorage.setItem(firstSyncStorageKey(organizationId), '1');
    setFirstSyncDone(true);
  };

  const showFriendlyError = (error: unknown) => {
    const raw = getQueryError(error);
    if (raw) setTechnicalError(raw);
    const mapped = mapIntegrationError(raw);
    return t(mapped.messageKey);
  };

  const connectGoogleMutation = useMutation({
    mutationFn: (customerId: string) => api.connectGoogleAds(organizationId, customerId, token!),
    onSuccess: (result) => {
      invalidateOrgData();
      setSelectedAdsId('');
      if (result && typeof result === 'object' && 'syncWarning' in result && result.syncWarning) {
        setTechnicalError(String(result.syncWarning));
        setSyncMessage({ type: 'error', text: t('errorSyncFailed') });
      } else {
        setSyncMessage({ type: 'success', text: t('syncSuccess') });
      }
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const connectGa4Mutation = useMutation({
    mutationFn: (data: { propertyId: string; displayName: string }) =>
      api.connectGa4(organizationId, data, token!),
    onSuccess: () => {
      invalidateOrgData();
      setSelectedGa4Id('');
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const connectGscMutation = useMutation({
    mutationFn: (siteUrl: string) => api.connectSearchConsole(organizationId, siteUrl, token!),
    onSuccess: () => {
      invalidateOrgData();
      setSelectedGscUrl('');
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const connectMetaMutation = useMutation({
    mutationFn: () =>
      api.connectMeta(organizationId, { adAccountId: metaAccountId, accessToken: metaToken }, token!),
    onSuccess: invalidateOrgData,
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const connectClarityMutation = useMutation({
    mutationFn: () =>
      api.connectClarity(
        organizationId,
        { projectId: clarityProjectId, apiToken: clarityToken, projectName: clarityName },
        token!,
      ),
    onSuccess: (result) => {
      invalidateOrgData();
      if (result && typeof result === 'object' && 'syncWarning' in result && result.syncWarning) {
        setTechnicalError(String(result.syncWarning));
        setSyncMessage({ type: 'error', text: t('errorSyncFailed') });
      } else {
        setSyncMessage({ type: 'success', text: t('syncSuccess') });
      }
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const connectClarityEnvMutation = useMutation({
    mutationFn: () => api.connectClarityFromEnv(organizationId, token!),
    onSuccess: (result) => {
      invalidateOrgData();
      if (result && typeof result === 'object' && 'syncWarning' in result && result.syncWarning) {
        setTechnicalError(String(result.syncWarning));
        setSyncMessage({ type: 'error', text: t('errorSyncFailed') });
      } else {
        setSyncMessage({ type: 'success', text: t('syncSuccess') });
      }
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const connectMetricaMutation = useMutation({
    mutationFn: () =>
      api.connectMetrica(
        organizationId,
        { counterId: metricaCounterId, oauthToken: metricaToken, counterName: metricaName },
        token!,
      ),
    onSuccess: (result) => {
      invalidateOrgData();
      if (result && typeof result === 'object' && 'syncWarning' in result && result.syncWarning) {
        setTechnicalError(String(result.syncWarning));
        setSyncMessage({ type: 'error', text: t('errorSyncFailed') });
      } else {
        setSyncMessage({ type: 'success', text: t('syncSuccess') });
      }
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const connectMetricaEnvMutation = useMutation({
    mutationFn: () => api.connectMetricaFromEnv(organizationId, token!),
    onSuccess: (result) => {
      invalidateOrgData();
      if (result && typeof result === 'object' && 'syncWarning' in result && result.syncWarning) {
        setTechnicalError(String(result.syncWarning));
        setSyncMessage({ type: 'error', text: t('errorSyncFailed') });
      } else {
        setSyncMessage({ type: 'success', text: t('syncSuccess') });
      }
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const syncEmailInboxMutation = useMutation({
    mutationFn: () => api.syncEmailInbox(organizationId, token!),
    onSuccess: (result) => {
      invalidateOrgData();
      markFirstSyncDone();
      setSyncMessage({
        type: 'success',
        text:
          result.message ||
          `${t('syncSuccess')} (${result.processed}/${result.fetched})`,
      });
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
  });

  const syncMutation = useMutation({
    mutationFn: (accountId: string) => api.queueSync(accountId, token!),
    onMutate: (accountId) => {
      setSyncingAccountId(accountId);
      setSyncMessage(null);
    },
    onSuccess: (result) => {
      markFirstSyncDone();
      setSyncMessage({
        type: 'success',
        text: result.queued ? t('syncQueued') : t('syncSuccess'),
      });
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
    onSettled: () => setSyncingAccountId(null),
  });

  const syncAllMutation = useMutation({
    mutationFn: async () => {
      const syncable = getSyncableLinkedAccounts(linkedAccounts);
      const outcomes: Array<{ name: string; ok: boolean; error?: string }> = [];

      for (const account of syncable) {
        try {
          await api.queueSync(account.id, token!);
          outcomes.push({
            name: account.accountName || providerLabel(account.provider, t),
            ok: true,
          });
        } catch (error) {
          const raw = getQueryError(error) || t('errorSyncFailed');
          setTechnicalError(raw);
          outcomes.push({
            name: account.accountName || providerLabel(account.provider, t),
            ok: false,
            error: raw,
          });
        }
      }

      return outcomes;
    },
    onMutate: () => {
      setSyncingAccountId('all');
      setSyncMessage(null);
    },
    onSuccess: (outcomes) => {
      invalidateOrgData();
      markFirstSyncDone();
      const failed = outcomes.filter((item) => !item.ok);
      if (failed.length === 0) {
        setSyncMessage({ type: 'success', text: t('syncSuccess') });
        return;
      }
      if (failed.length < outcomes.length) {
        setSyncMessage({
          type: 'error',
          text: t('syncPartialSuccess')
            .replace('{ok}', String(outcomes.length - failed.length))
            .replace('{failed}', String(failed.length))
            .replace('{details}', failed.map((item) => item.name).join(', ')),
        });
        return;
      }
      setSyncMessage({
        type: 'error',
        text: showFriendlyError(new Error(failed[0]?.error || t('errorSyncFailed'))),
      });
    },
    onSettled: () => setSyncingAccountId(null),
  });

  const maintenanceTimelineMutation = useMutation({
    mutationFn: () => api.backfillTimeline(organizationId, token!),
    onMutate: () => setMaintenanceRunning('timeline'),
    onSuccess: (result) => {
      setSyncMessage({
        type: 'success',
        text: `${t('syncSuccess')} (${result.totalEntries} kayıt)`,
      });
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
    onSettled: () => setMaintenanceRunning(null),
  });

  const maintenanceAttributionMutation = useMutation({
    mutationFn: () => api.backfillPersonAttribution(organizationId, token!),
    onMutate: () => setMaintenanceRunning('attribution'),
    onSuccess: (result) => {
      setSyncMessage({
        type: 'success',
        text: `${t('syncSuccess')} (${result.updated}/${result.candidates})`,
      });
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
    onSettled: () => setMaintenanceRunning(null),
  });

  const maintenanceQuotesMutation = useMutation({
    mutationFn: () => api.syncQuotes(organizationId, token!),
    onMutate: () => setMaintenanceRunning('quotes'),
    onSuccess: (result) => {
      setSyncMessage({
        type: 'success',
        text: result.message || `${t('syncSuccess')} (${result.processed} işlendi)`,
      });
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
    onSettled: () => setMaintenanceRunning(null),
  });

  const maintenanceQualityMutation = useMutation({
    mutationFn: () => api.runDataQualityCheck(organizationId, token!),
    onMutate: () => setMaintenanceRunning('quality'),
    onSuccess: (result) => {
      const score = typeof result.score === 'number' ? result.score : null;
      setSyncMessage({
        type: 'success',
        text: score !== null ? `${t('syncSuccess')} (skor: ${score})` : t('syncSuccess'),
      });
    },
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
    onSettled: () => setMaintenanceRunning(null),
  });

  const maintenanceOrgSyncMutation = useMutation({
    mutationFn: () => api.syncOrganizationSources(organizationId, token!),
    onMutate: () => setMaintenanceRunning('org-sync'),
    onSuccess: () => setSyncMessage({ type: 'success', text: t('syncSuccess') }),
    onError: (error) => {
      setSyncMessage({ type: 'error', text: showFriendlyError(error) });
    },
    onSettled: () => setMaintenanceRunning(null),
  });

  const maintenanceBusy = maintenanceRunning !== null;

  const renderSyncButton = (accountId: string, size: 'sm' | 'default' = 'sm') => (
    <Button
      size={size}
      variant="outline"
      onClick={() => syncMutation.mutate(accountId)}
      disabled={syncingAccountId !== null}
    >
      <RefreshCw className={`h-4 w-4 mr-2 ${syncingAccountId === accountId ? 'animate-spin' : ''}`} />
      {syncingAccountId === accountId ? t('updatingData') : t('updateData')}
    </Button>
  );

  useEffect(() => {
    const errors = [
      getQueryError(customersQuery.error),
      getQueryError(ga4Query.error),
      getQueryError(gscQuery.error),
    ].filter((msg): msg is string => Boolean(msg));
    if (errors.length > 0) {
      setTechnicalError(errors[0]);
    }
  }, [customersQuery.error, ga4Query.error, gscQuery.error]);

  const refetchGoogleLists = () => {
    queryClient.invalidateQueries({ queryKey: ['google-customers', organizationId] });
    queryClient.invalidateQueries({ queryKey: ['ga4-properties', organizationId] });
    queryClient.invalidateQueries({ queryKey: ['gsc-sites', organizationId] });
  };

  const renderFriendlyQueryError = (error: unknown) => {
    const raw = getQueryError(error);
    if (!raw) return null;
    const mapped = mapIntegrationError(raw);
    return (
      <MessageBanner type="error">
        <span>{t(mapped.messageKey)}</span>
        {mapped.messageKey === 'errorGeneric' && (
          <span className="block mt-1 text-xs opacity-90">{t('showTechnicalHint')}</span>
        )}
        {(mapped.messageKey === 'errorApiUnreachable' || mapped.messageKey === 'errorGeneric') && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={refetchGoogleLists}
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            {t('updateData')}
          </Button>
        )}
      </MessageBanner>
    );
  };

  const googleAdsLinked = linkedAccounts.some(
    (a) => a.provider === 'GOOGLE_ADS' && a.metadata?.type === 'ads_account',
  );
  const ga4Linked = linkedAccounts.some((a) => a.provider === 'GA4');
  const gscLinked = linkedAccounts.some((a) => a.provider === 'SEARCH_CONSOLE');
  const metaLinked = linkedAccounts.some((a) => a.provider === 'META_ADS');

  const linkedAdsAccounts = useMemo(
    () => listGoogleAdsAccounts(linkedAccounts),
    [linkedAccounts],
  );
  const linkedGa4Account = linkedAccounts.find((a) => a.provider === 'GA4');
  const linkedGscAccount = linkedAccounts.find((a) => a.provider === 'SEARCH_CONSOLE');

  const linkedAdsCustomerIds = useMemo(
    () =>
      new Set(
        linkedAdsAccounts.map((account) =>
          normalizeCustomerId(account.externalAccountId ?? ''),
        ),
      ),
    [linkedAdsAccounts],
  );

  const availableAdsCustomers = useMemo(
    () =>
      (customersQuery.data ?? []).filter(
        (customer) =>
          !linkedAdsCustomerIds.has(normalizeCustomerId(String(customer.customerId))),
      ),
    [customersQuery.data, linkedAdsCustomerIds],
  );

  const adsStatusLabel = useMemo(() => {
    if (linkedAdsAccounts.length === 0) return undefined;
    if (linkedAdsAccounts.length === 1) {
      return linkedAdsAccounts[0].accountName || linkedAdsAccounts[0].externalAccountId;
    }
    return t('linkedAdsAccountsCount').replace('{count}', String(linkedAdsAccounts.length));
  }, [linkedAdsAccounts, t]);

  const googleCardStatus: ConnectionStatus = useMemo(() => {
    if (!isGoogleConnected) return 'not_connected';
    if (googleAdsLinked && ga4Linked && gscLinked) return 'connected';
    return 'setup_required';
  }, [isGoogleConnected, googleAdsLinked, ga4Linked, gscLinked]);

  const setupSteps = useMemo(
    () => [
      { label: t('setupStepGoogleAccount'), done: isGoogleConnected },
      { label: t('setupStepGoogleAds'), done: googleAdsLinked },
      { label: t('setupStepGa4'), done: ga4Linked },
      { label: t('setupStepGsc'), done: gscLinked },
      { label: t('setupStepFirstSync'), done: firstSyncDone },
    ],
    [t, isGoogleConnected, googleAdsLinked, ga4Linked, gscLinked, firstSyncDone],
  );

  const setupPercent = Math.round(
    (setupSteps.filter((s) => s.done).length / setupSteps.length) * 100,
  );

  const googleLinkedAccounts = linkedAccounts.filter(
    (a) =>
      (a.provider === 'GOOGLE_ADS' && a.metadata?.type === 'ads_account') ||
      a.provider === 'GA4' ||
      a.provider === 'SEARCH_CONSOLE',
  );

  return (
    <DashboardShell>
      <PageShell fullWidth>
        <DashboardHero
          title={t('connectionsTitle')}
          subtitle={t('connectionsSubtitle')}
          actions={
            getSyncableLinkedAccounts(linkedAccounts).length > 0 ? (
              <Button
                onClick={() => syncAllMutation.mutate()}
                disabled={syncingAccountId !== null}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${syncingAccountId === 'all' ? 'animate-spin' : ''}`} />
                {syncingAccountId === 'all' ? t('updatingData') : t('updateAllData')}
              </Button>
            ) : undefined
          }
        />

        {!orgsQuery.isLoading && orgsQuery.data && orgsQuery.data.length > 1 && (
          <div className="max-w-md">
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
              {t('integrationsOrgLabel')}
            </label>
            <select
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
              value={organizationId}
              onChange={(e) => setSelectedOrg(e.target.value)}
            >
              {orgsQuery.data.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {syncMessage && (
          <MessageBanner type={syncMessage.type === 'success' ? 'success' : 'error'}>
            {syncMessage.text}
          </MessageBanner>
        )}

        <SetupProgress
          title={t('setupProgressTitle')}
          percent={setupPercent}
          completeLabel={t('setupProgressComplete')}
          steps={setupSteps}
        />

        <Card className="shadow-card">
          <CardHeader className="p-6 pb-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <CardTitle className="text-xl">{t('googleCardTitle')}</CardTitle>
                <CardDescription className="text-base">{t('googleCardInfo')}</CardDescription>
              </div>
              <ConnectionStatusBadge
                status={googleCardStatus}
                connectedLabel={t('integrationsStatusConnected')}
                setupRequiredLabel={t('statusSetupRequired')}
                notConnectedLabel={t('statusNotConnected')}
                size="large"
              />
            </div>
          </CardHeader>
          <CardContent className="p-6 pt-0 space-y-6">
            {currentOrgName && (
              <p className="text-sm text-muted-foreground rounded-xl border border-dashed p-4">
                <span className="font-medium text-foreground">{currentOrgName}</span>
                {' — '}
                {t('googleOAuthOrgHint')}
              </p>
            )}

            {linkMessage && <MessageBanner type="success">{linkMessage}</MessageBanner>}

            {!isGoogleConnected ? (
              <div className="rounded-xl border bg-muted/20 p-6 space-y-4">
                <p className="text-sm text-muted-foreground">{t('googleOAuthRequired')}</p>
                <Button size="lg" onClick={startGoogleLink} disabled={linkingGoogle}>
                  {t('connectGoogle')}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30 p-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-6 w-6 text-emerald-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-emerald-900 dark:text-emerald-100">
                        {t('googleConnectedAccount')}
                      </p>
                      <p className="text-sm text-emerald-800/80 dark:text-emerald-200/80">
                        {googleOAuthAccount?.accountName || googleOAuthAccount?.id}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" className="shrink-0" onClick={startGoogleLink} disabled={linkingGoogle}>
                    {t('refreshGoogleAccount')}
                  </Button>
                </div>

                <div className="rounded-xl border p-5 bg-muted/10">
                  <GoogleServiceStatusRow
                    label={t('googleAdsLabel')}
                    connected={googleAdsLinked}
                    accountName={adsStatusLabel}
                    connectedLabel={t('serviceStatusConnected')}
                    pendingLabel={t('serviceStatusPending')}
                  />
                  <GoogleServiceStatusRow
                    label={t('googleGa4Label')}
                    connected={ga4Linked}
                    accountName={linkedGa4Account?.accountName}
                    connectedLabel={t('serviceStatusConnected')}
                    pendingLabel={t('serviceStatusPending')}
                  />
                  <GoogleServiceStatusRow
                    label={t('googleGscLabel')}
                    connected={gscLinked}
                    accountName={linkedGscAccount?.accountName || linkedGscAccount?.externalAccountId}
                    connectedLabel={t('serviceStatusConnected')}
                    pendingLabel={t('serviceStatusPending')}
                  />
                </div>

                <p className="text-sm text-muted-foreground">{t('googleSetupHint')}</p>

                {customersQuery.isLoading || ga4Query.isLoading || gscQuery.isLoading ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  <div className="grid gap-5 md:grid-cols-3">
                    <div className="space-y-3 md:col-span-3">
                      <div>
                        <p className="text-sm font-medium">{t('googleAdsSelectLabel')}</p>
                        {linkedAdsAccounts.length > 0 && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {t('linkedAdsAccountsCount').replace(
                              '{count}',
                              String(linkedAdsAccounts.length),
                            )}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">{t('multiAdsHint')}</p>
                      </div>

                      {linkedAdsAccounts.map((account) => (
                        <div
                          key={account.id}
                          className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="font-medium truncate">
                              {account.accountName || account.externalAccountId}
                            </p>
                            {account.externalAccountId && account.accountName && (
                              <p className="text-xs text-muted-foreground">{account.externalAccountId}</p>
                            )}
                            {account.lastSyncError && (
                              <p className="text-xs text-destructive mt-1">{account.lastSyncError}</p>
                            )}
                          </div>
                          {renderSyncButton(account.id, 'default')}
                        </div>
                      ))}

                      {availableAdsCustomers.length > 0 ? (
                        <div className="space-y-3 rounded-xl border p-4">
                          <p className="text-sm font-medium">
                            {linkedAdsAccounts.length > 0
                              ? t('addAnotherAdsAccount')
                              : t('googleAdsSelectLabel')}
                          </p>
                          <select
                            className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                            value={selectedAdsId}
                            onChange={(e) => setSelectedAdsId(e.target.value)}
                          >
                            <option value="">{t('selectAccount')}</option>
                            {availableAdsCustomers.map((customer) => {
                              const customerId = String(customer.customerId);
                              return (
                                <option key={customerId} value={customerId}>
                                  {String(customer.descriptiveName || customer.customerId)}
                                </option>
                              );
                            })}
                          </select>
                          {selectedAdsId && (
                            <Button
                              className="w-full sm:w-auto"
                              onClick={() => connectGoogleMutation.mutate(selectedAdsId)}
                              disabled={connectGoogleMutation.isPending}
                            >
                              {t('connectSelected')}
                            </Button>
                          )}
                        </div>
                      ) : !googleAdsLinked ? (
                        <MessageBanner type="info">{t('errorAdsNotFound')}</MessageBanner>
                      ) : null}

                      {!googleAdsLinked && renderFriendlyQueryError(customersQuery.error)}
                    </div>

                    <div className="space-y-3">
                      <IntegrationSelectField
                        label={t('googleGa4SelectLabel')}
                        value={selectedGa4Id}
                        onChange={setSelectedGa4Id}
                        placeholder={t('selectAccount')}
                        linked={ga4Linked}
                        linkedLabel={t('accountSelected')}
                        connectedValue={linkedGa4Account?.externalAccountId ?? undefined}
                        connectedName={linkedGa4Account?.accountName ?? undefined}
                        changeAccountLabel={t('changeAccount')}
                        cancelChangeLabel={t('cancelChange')}
                        disabled={!ga4Query.data?.length}
                        options={(ga4Query.data ?? []).map((property) => ({
                          value: property.propertyId,
                          label: property.displayName,
                        }))}
                      />
                      {!ga4Linked && renderFriendlyQueryError(ga4Query.error)}
                      {!ga4Linked && !ga4Query.isLoading && ga4Query.data?.length === 0 && (
                        <MessageBanner type="info">{t('errorGa4NotFound')}</MessageBanner>
                      )}
                      {!ga4Linked && selectedGa4Id && (
                        <Button
                          className="w-full"
                          onClick={() => {
                            const property = ga4Query.data?.find((p) => p.propertyId === selectedGa4Id);
                            if (property) {
                              connectGa4Mutation.mutate({
                                propertyId: property.propertyId,
                                displayName: property.displayName,
                              });
                            }
                          }}
                          disabled={connectGa4Mutation.isPending}
                        >
                          {t('connectSelected')}
                        </Button>
                      )}
                      {ga4Linked && linkedGa4Account && renderSyncButton(linkedGa4Account.id, 'default')}
                      {ga4Linked && selectedGa4Id && selectedGa4Id !== linkedGa4Account?.externalAccountId && (
                        <Button
                          className="w-full"
                          onClick={() => {
                            const property = ga4Query.data?.find((p) => p.propertyId === selectedGa4Id);
                            if (property) {
                              connectGa4Mutation.mutate({
                                propertyId: property.propertyId,
                                displayName: property.displayName,
                              });
                            }
                          }}
                          disabled={connectGa4Mutation.isPending}
                        >
                          {t('connectSelected')}
                        </Button>
                      )}
                    </div>

                    <div className="space-y-3">
                      <p className="text-xs text-muted-foreground">{t('singleAccountHint')}</p>
                      <IntegrationSelectField
                        label={t('googleGscSelectLabel')}
                        value={selectedGscUrl}
                        onChange={setSelectedGscUrl}
                        placeholder={t('selectAccount')}
                        linked={gscLinked}
                        linkedLabel={t('accountSelected')}
                        connectedValue={linkedGscAccount?.externalAccountId ?? undefined}
                        connectedName={
                          linkedGscAccount?.accountName || linkedGscAccount?.externalAccountId || undefined
                        }
                        changeAccountLabel={t('changeAccount')}
                        cancelChangeLabel={t('cancelChange')}
                        disabled={!gscQuery.data?.length}
                        options={(gscQuery.data ?? []).map((site) => ({
                          value: site.siteUrl,
                          label: site.siteUrl,
                        }))}
                      />
                      {!gscLinked && renderFriendlyQueryError(gscQuery.error)}
                      {!gscLinked && !gscQuery.isLoading && gscQuery.data?.length === 0 && (
                        <MessageBanner type="info">{t('errorGscNotFound')}</MessageBanner>
                      )}
                      {!gscLinked && selectedGscUrl && (
                        <Button
                          className="w-full"
                          onClick={() => connectGscMutation.mutate(selectedGscUrl)}
                          disabled={connectGscMutation.isPending}
                        >
                          {t('connectSelected')}
                        </Button>
                      )}
                      {gscLinked && linkedGscAccount && renderSyncButton(linkedGscAccount.id, 'default')}
                      {gscLinked && selectedGscUrl && selectedGscUrl !== linkedGscAccount?.externalAccountId && (
                        <Button
                          className="w-full"
                          onClick={() => connectGscMutation.mutate(selectedGscUrl)}
                          disabled={connectGscMutation.isPending}
                        >
                          {t('connectSelected')}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <CollapsibleBlock title={t('showTechnicalDetails')} description={t('technicalDetailsDesc')}>
          {technicalError && (
            <div className="rounded-lg border border-red-200 bg-red-50/50 dark:border-red-900 dark:bg-red-950/20 p-3">
              <p className="text-xs font-medium text-muted-foreground mb-1">{t('technicalErrorLabel')}</p>
              <p className="text-xs font-mono break-all">{technicalError}</p>
            </div>
          )}

          {isGoogleConnected && (
            <>
              <p className="text-sm font-medium">{t('gcpSetupTitle')}</p>
              <p className="text-xs text-muted-foreground">{t('gcpSetupHint')}</p>
              <ul className="space-y-2 text-sm">
                {GCP_API_LINKS.map((api) => {
                  const status = gcpApiStatuses[api.id];
                  return (
                    <li key={api.url} className="flex items-center justify-between gap-3 rounded-lg border p-3 bg-background">
                      <span>{t(api.labelKey)}</span>
                      {status === 'loading' && <span className="text-muted-foreground text-xs">...</span>}
                      {status === 'enabled' && (
                        <span className="text-emerald-600 text-xs font-medium flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t('gcpEnabled')}
                        </span>
                      )}
                      {status === 'disabled' && (
                        <a
                          href={api.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary text-xs font-medium hover:underline"
                        >
                          {t('gcpEnableLink')} →
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <div className="space-y-3 pt-2">
            <p className="text-sm font-medium">{t('syncSectionTitle')}</p>
            <p className="text-xs text-muted-foreground">{t('syncSectionDesc')}</p>
            {linkedAccounts.length === 0 ? (
              <MessageBanner type="info">{t('syncNoAccounts')}</MessageBanner>
            ) : (
              <div className="space-y-2">
                {linkedAccounts.map((account) => (
                  <AccountLinkRow
                    key={account.id}
                    title={account.accountName || account.provider}
                    subtitle={providerLabel(account.provider, t)}
                    linked
                    linkedLabel={t('integrationsStatusConnected')}
                    action={renderSyncButton(account.id)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 pt-2 border-t">
            <p className="text-sm font-medium">{t('maintenanceTitle')}</p>
            <p className="text-xs text-muted-foreground">{t('integrationsAdvancedHint')}</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <Button variant="outline" size="sm" disabled={!organizationId || maintenanceBusy} onClick={() => maintenanceTimelineMutation.mutate()}>
                <RefreshCw className={`mr-2 h-4 w-4 ${maintenanceRunning === 'timeline' ? 'animate-spin' : ''}`} />
                {maintenanceRunning === 'timeline' ? t('maintenanceRunning') : t('maintenanceTimelineBackfill')}
              </Button>
              <Button variant="outline" size="sm" disabled={!organizationId || maintenanceBusy} onClick={() => maintenanceAttributionMutation.mutate()}>
                <RefreshCw className={`mr-2 h-4 w-4 ${maintenanceRunning === 'attribution' ? 'animate-spin' : ''}`} />
                {maintenanceRunning === 'attribution' ? t('maintenanceRunning') : t('maintenanceAttributionBackfill')}
              </Button>
              <Button variant="outline" size="sm" disabled={!organizationId || maintenanceBusy} onClick={() => maintenanceQuotesMutation.mutate()}>
                <RefreshCw className={`mr-2 h-4 w-4 ${maintenanceRunning === 'quotes' ? 'animate-spin' : ''}`} />
                {maintenanceRunning === 'quotes' ? t('maintenanceRunning') : t('maintenanceQuotesSync')}
              </Button>
              <Button variant="outline" size="sm" disabled={!organizationId || maintenanceBusy} onClick={() => maintenanceQualityMutation.mutate()}>
                <RefreshCw className={`mr-2 h-4 w-4 ${maintenanceRunning === 'quality' ? 'animate-spin' : ''}`} />
                {maintenanceRunning === 'quality' ? t('maintenanceRunning') : t('maintenanceDataQuality')}
              </Button>
              <Button variant="outline" size="sm" disabled={!organizationId || maintenanceBusy} onClick={() => maintenanceOrgSyncMutation.mutate()}>
                <RefreshCw className={`mr-2 h-4 w-4 ${maintenanceRunning === 'org-sync' ? 'animate-spin' : ''}`} />
                {maintenanceRunning === 'org-sync' ? t('maintenanceRunning') : t('maintenanceOrgSync')}
              </Button>
            </div>
          </div>
        </CollapsibleBlock>

        <CollapsibleBlock title={t('advancedConnectionsTitle')} description={t('advancedConnectionsDesc')}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('metaAds')}</CardTitle>
              <CardDescription>{t('metaCardInfo')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 max-w-xl">
              {metaLinked && (
                <MessageBanner type="success">{t('integrationsStatusConnected')}</MessageBanner>
              )}
              <Input placeholder={t('metaAccountPlaceholder')} value={metaAccountId} onChange={(e) => setMetaAccountId(e.target.value)} />
              <Input placeholder={t('metaTokenPlaceholder')} value={metaToken} onChange={(e) => setMetaToken(e.target.value)} />
              <Button onClick={() => connectMetaMutation.mutate()} disabled={connectMetaMutation.isPending}>
                {t('connectMeta')}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('clarity')}</CardTitle>
              <CardDescription>{t('clarityCardInfo')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-xl">
              {clarityIsConnected ? (
                <MessageBanner type="success">
                  <p className="font-medium">{t('clarityConnected')}</p>
                  {clarityLinkedAccounts.map((account) => (
                    <p key={account.id} className="mt-1 text-sm">
                      {account.accountName || account.externalAccountId}
                    </p>
                  ))}
                </MessageBanner>
              ) : (
                <>
                  <CollapsibleBlock title={t('clarityEnvTitle')} description={t('clarityEnvRestart')}>
                    {clarityEnvQuery.isLoading && organizationId && <Skeleton className="h-10 w-full" />}
                    {!clarityEnvQuery.isLoading && clarityEnvQuery.data?.envConfigured && (
                      <>
                        <MessageBanner type="success">{t('clarityEnvReady')}</MessageBanner>
                        <Button onClick={() => connectClarityEnvMutation.mutate()} disabled={connectClarityEnvMutation.isPending}>
                          {t('clarityEnvConnect')}
                        </Button>
                      </>
                    )}
                    {!clarityEnvQuery.isLoading && clarityEnvQuery.data && !clarityEnvQuery.data.envConfigured && (
                      <MessageBanner type="info">{t('clarityEnvMissing').replace('{vars}', clarityEnvQuery.data.envMissing.join(', ') || 'CLARITY_API_TOKEN, CLARITY_PROJECT_ID')}</MessageBanner>
                    )}
                  </CollapsibleBlock>
                  <CollapsibleBlock title={t('clarityManualTitle')} description={t('integrationsManualOptional')}>
                    <Input placeholder={t('clarityNamePlaceholder')} value={clarityName} onChange={(e) => setClarityName(e.target.value)} />
                    <Input placeholder={t('clarityProjectPlaceholder')} value={clarityProjectId} onChange={(e) => setClarityProjectId(e.target.value)} />
                    <Input placeholder={t('clarityTokenPlaceholder')} value={clarityToken} onChange={(e) => setClarityToken(e.target.value)} />
                    <Button onClick={() => connectClarityMutation.mutate()} disabled={connectClarityMutation.isPending}>
                      {t('connectClarity')}
                    </Button>
                  </CollapsibleBlock>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('yandexMetrica')}</CardTitle>
              <CardDescription>{t('metricaCardInfo')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-xl">
              {metricaIsConnected ? (
                <MessageBanner type="success">
                  <p className="font-medium">{t('metricaConnected')}</p>
                  {metricaLinkedAccounts.map((account) => (
                    <div key={account.id} className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-sm">{account.accountName || account.externalAccountId}</p>
                      {renderSyncButton(account.id)}
                    </div>
                  ))}
                </MessageBanner>
              ) : (
                <>
                  <CollapsibleBlock title={t('metricaEnvTitle')} description={t('metricaEnvRestart')}>
                    {metricaEnvQuery.isLoading && organizationId && <Skeleton className="h-10 w-full" />}
                    {!metricaEnvQuery.isLoading && metricaEnvQuery.data?.envConfigured && (
                      <>
                        <MessageBanner type="success">{t('metricaEnvReady')}</MessageBanner>
                        <Button onClick={() => connectMetricaEnvMutation.mutate()} disabled={connectMetricaEnvMutation.isPending}>
                          {t('metricaEnvConnect')}
                        </Button>
                      </>
                    )}
                    {!metricaEnvQuery.isLoading && metricaEnvQuery.data && !metricaEnvQuery.data.envConfigured && (
                      <MessageBanner type="info">{t('metricaEnvMissing').replace('{vars}', metricaEnvQuery.data.envMissing.join(', ') || 'YANDEX_METRICA_OAUTH_TOKEN, YANDEX_METRICA_COUNTER_ID')}</MessageBanner>
                    )}
                  </CollapsibleBlock>
                  <CollapsibleBlock title={t('metricaManualTitle')} description={t('integrationsManualOptional')}>
                    <Input placeholder={t('metricaNamePlaceholder')} value={metricaName} onChange={(e) => setMetricaName(e.target.value)} />
                    <Input placeholder={t('metricaCounterPlaceholder')} value={metricaCounterId} onChange={(e) => setMetricaCounterId(e.target.value)} />
                    <Input placeholder={t('metricaTokenPlaceholder')} value={metricaToken} onChange={(e) => setMetricaToken(e.target.value)} />
                    <Button onClick={() => connectMetricaMutation.mutate()} disabled={connectMetricaMutation.isPending}>
                      {t('connectMetrica')}
                    </Button>
                  </CollapsibleBlock>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('emailInboxTitle')}</CardTitle>
              <CardDescription>{t('emailCardInfo')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-xl">
              <CollapsibleBlock title={t('emailInboxEnvTitle')} description={t('emailInboxHint')}>
                {emailInboxQuery.isLoading && organizationId && <Skeleton className="h-10 w-full" />}
                {!emailInboxQuery.isLoading && emailInboxQuery.data?.imapConfigured === true && (
                  <>
                    <MessageBanner type="success">{t('emailInboxEnvReady')}</MessageBanner>
                    <Button onClick={() => syncEmailInboxMutation.mutate()} disabled={syncEmailInboxMutation.isPending}>
                      <RefreshCw className={`mr-2 h-4 w-4 ${syncEmailInboxMutation.isPending ? 'animate-spin' : ''}`} />
                      {t('emailInboxSync')}
                    </Button>
                  </>
                )}
                {!emailInboxQuery.isLoading && emailInboxQuery.data && emailInboxQuery.data.imapConfigured !== true && (
                  <MessageBanner type="info">{t('emailInboxNotConfigured')}</MessageBanner>
                )}
              </CollapsibleBlock>
            </CardContent>
          </Card>
        </CollapsibleBlock>
      </PageShell>
    </DashboardShell>
  );
}
