import type { ApiResponse, AuthTokens, AuthUser } from '@adsphere/shared';
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  setAuthSession,
} from './auth-storage';

function getApiUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined') {
    return '/api/v1';
  }
  return 'http://localhost:4000/api/v1';
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions extends RequestInit {
  token?: string | null;
  skipAuthRefresh?: boolean;
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;

    try {
      const response = await fetch(`${getApiUrl()}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      const body = (await response.json()) as ApiResponse<AuthTokens>;
      if (!response.ok || body.success === false || !body.data) return null;

      setAuthSession({
        accessToken: body.data.accessToken,
        refreshToken: body.data.refreshToken,
        user: getStoredUser() ?? undefined,
      });
      return body.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

function redirectToLogin() {
  if (typeof window === 'undefined') return;
  clearAuthSession();
  if (!window.location.pathname.startsWith('/auth/')) {
    window.location.href = '/auth/login';
  }
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { token: explicitToken, headers, skipAuthRefresh, ...rest } = options;
  let token = explicitToken ?? getAccessToken();
  const baseUrl = getApiUrl();

  async function doFetch(authToken: string | null | undefined) {
    return fetch(`${baseUrl}${endpoint}`, {
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...headers,
      },
    });
  }

  let response: Response;
  try {
    response = await doFetch(token);
  } catch {
    throw new ApiError(
      'API sunucusuna bağlanılamadı. API sunucusunun çalıştığını kontrol edin.',
      0,
    );
  }

  if (response.status === 401 && token && !skipAuthRefresh && !endpoint.startsWith('/auth/')) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      token = newToken;
      response = await doFetch(newToken);
    } else {
      redirectToLogin();
      throw new ApiError('Oturum süresi doldu. Lütfen tekrar giriş yapın.', 401);
    }
  }

  let body: ApiResponse<T>;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError('Geçersiz API yanıtı', response.status);
  }

  if (!response.ok || body.success === false) {
    const message = Array.isArray(body.error)
      ? body.error.join(', ')
      : body.error || 'Request failed';
    if (response.status === 401 && !skipAuthRefresh && !endpoint.startsWith('/auth/')) {
      redirectToLogin();
    }
    throw new ApiError(message, response.status);
  }

  if (body.data === undefined) {
    throw new ApiError('API yanıtında veri bulunamadı', response.status);
  }

  return body.data as T;
}

async function downloadFile(
  endpoint: string,
  token: string,
  filename: string,
): Promise<void> {
  const response = await fetch(`${getApiUrl()}${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new ApiError('Dosya indirilemedi', response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const api = {
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    organizationName?: string;
  }) =>
    request<{ user: AuthUser; accessToken: string; refreshToken: string; expiresIn: number }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(data) },
    ),

  login: (data: { email: string; password: string; twoFactorCode?: string }) =>
    request<
      | { user: AuthUser; accessToken: string; refreshToken: string; expiresIn: number }
      | { requiresTwoFactor: true }
    >('/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  refresh: (refreshToken: string) =>
    request<AuthTokens>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
      skipAuthRefresh: true,
    }),

  logout: (refreshToken: string, token: string) =>
    request<{ message: string }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
      token,
    }),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, password: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),

  me: (token: string) => request<AuthUser>('/auth/me', { token }),

  setup2fa: (token: string) =>
    request<{ secret: string; qrCode: string }>('/auth/2fa/setup', {
      method: 'POST',
      token,
    }),

  enable2fa: (code: string, token: string) =>
    request<{ message: string }>('/auth/2fa/enable', {
      method: 'POST',
      body: JSON.stringify({ code }),
      token,
    }),

  disable2fa: (code: string, token: string) =>
    request<{ message: string }>('/auth/2fa/disable', {
      method: 'POST',
      body: JSON.stringify({ code }),
      token,
    }),

  getOrganizations: (token: string) =>
    request<
      Array<{
        id: string;
        name: string;
        slug: string;
        type: string;
        connectedAccounts: Array<{
          id: string;
          provider: string;
          accountName: string | null;
          externalAccountId?: string;
          metadata?: { type?: string; propertyId?: string; siteUrl?: string };
          lastSyncAt?: string | null;
          lastSyncError?: string | null;
        }>;
      }>
    >('/organizations', { token }),

  getGoogleAdsAccounts: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>('/google-ads/accounts/' + organizationId, { token }),

  listGoogleCustomers: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>('/google-ads/customers/' + organizationId, { token }),

  connectGoogleAds: (organizationId: string, customerId: string, token: string) =>
    request<Record<string, unknown>>(
      `/google-ads/connect/${organizationId}/${customerId}`,
      { method: 'POST', token },
    ),

  syncGoogleAds: (connectedAccountId: string, token: string) =>
    request<{ campaigns: number; keywords: number }>(
      `/google-ads/sync/${connectedAccountId}`,
      { method: 'POST', token },
    ),

  getDashboard: (connectedAccountId: string, token: string) =>
    request<Record<string, number>>('/google-ads/dashboard/' + connectedAccountId, { token }),

  getCampaigns: (
    connectedAccountId: string,
    token: string,
    page = 1,
    filters?: { status?: string; search?: string },
  ) => {
    const params = new URLSearchParams({ page: String(page) });
    if (filters?.status) params.set('status', filters.status);
    if (filters?.search) params.set('search', filters.search);
    return request<{
      items: Array<Record<string, unknown>>;
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/google-ads/campaigns/${connectedAccountId}?${params}`, { token });
  },

  downloadCampaignReport: (
    connectedAccountId: string,
    token: string,
    format: 'csv' | 'excel' | 'pdf',
    status?: string,
  ) => {
    const params = new URLSearchParams({ format });
    if (status) params.set('status', status);
    const ext = format === 'excel' ? 'xlsx' : format;
    return downloadFile(
      `/reports/campaigns/${connectedAccountId}?${params}`,
      token,
      `kampanyalar.${ext}`,
    );
  },

  search: (organizationId: string, token: string, q: string) =>
    request<{
      campaigns: Array<{ id: string; type: string; name: string; status: string; spend: number }>;
      keywords: Array<{ id: string; type: string; text: string; clicks: number }>;
      queries: Array<{ id: string; type: string; query: string; clicks: number }>;
      metaCampaigns: Array<{ id: string; type: string; name: string; spend: number }>;
    }>(`/search/${organizationId}?q=${encodeURIComponent(q)}`, { token }),

  getAlertRules: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/alerts/rules/${organizationId}`, { token }),

  createAlertRule: (
    organizationId: string,
    token: string,
    data: { type: string; threshold: number; connectedAccountId?: string },
  ) =>
    request<Record<string, unknown>>(`/alerts/rules/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  toggleAlertRule: (ruleId: string, token: string) =>
    request<Record<string, unknown>>(`/alerts/rules/${ruleId}/toggle`, {
      method: 'PATCH',
      token,
    }),

  deleteAlertRule: (ruleId: string, token: string) =>
    request<{ deleted: boolean }>(`/alerts/rules/${ruleId}`, {
      method: 'DELETE',
      token,
    }),

  getMetaCampaigns: (connectedAccountId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/meta-ads/campaigns/${connectedAccountId}`, { token }),

  getClarityMetrics: (connectedAccountId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/clarity/metrics/${connectedAccountId}`, { token }),

  getMetricaMetrics: (connectedAccountId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/metrica/metrics/${connectedAccountId}`, { token }),

  getMetricaEnvSetup: (organizationId: string, token: string) =>
    request<{
      envConfigured: boolean;
      envMissing: string[];
      counterId?: string;
      counterName?: string;
      connected: boolean;
      connectedAccounts: Array<Record<string, unknown>>;
    }>(`/metrica/setup/${organizationId}`, { token }),

  listMetricaCounters: (organizationId: string, token: string) =>
    request<Array<{ id: number; name: string; site: string; status: string }>>(
      `/metrica/counters/${organizationId}`,
      { token },
    ),

  connectMetrica: (
    organizationId: string,
    data: { counterId: string; oauthToken: string; counterName: string },
    token: string,
  ) =>
    request<Record<string, unknown>>(`/metrica/connect/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  connectMetricaFromEnv: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/metrica/connect-env/${organizationId}`, {
      method: 'POST',
      token,
    }),

  queueSync: (connectedAccountId: string, token: string) =>
    request<{ queued: boolean; synced?: boolean; connectedAccountId?: string }>(
      `/sync/account/${connectedAccountId}`,
      { method: 'POST', token },
    ),

  listGa4Properties: (organizationId: string, token: string) =>
    request<Array<{ propertyId: string; displayName: string }>>(`/ga4/properties/${organizationId}`, { token }),

  connectGa4: (organizationId: string, data: { propertyId: string; displayName: string }, token: string) =>
    request<Record<string, unknown>>(`/ga4/connect/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  getGa4Metrics: (connectedAccountId: string, token: string) =>
    request<{ metrics: Array<Record<string, unknown>>; totals: Record<string, number> }>(
      `/ga4/metrics/${connectedAccountId}`,
      { token },
    ),

  listSearchConsoleSites: (organizationId: string, token: string) =>
    request<Array<{ siteUrl: string; permissionLevel: string }>>(
      `/search-console/sites/${organizationId}`,
      { token },
    ),

  connectSearchConsole: (organizationId: string, siteUrl: string, token: string) =>
    request<Record<string, unknown>>(
      `/search-console/connect/${organizationId}?siteUrl=${encodeURIComponent(siteUrl)}`,
      { method: 'POST', token },
    ),

  connectMeta: (organizationId: string, data: { adAccountId: string; accessToken: string }, token: string) =>
    request<Record<string, unknown>>(`/meta-ads/connect/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  connectClarity: (
    organizationId: string,
    data: { projectId: string; apiToken: string; projectName: string },
    token: string,
  ) =>
    request<Record<string, unknown>>(`/clarity/connect/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  getClarityEnvSetup: (organizationId: string, token: string) =>
    request<{
      envConfigured: boolean;
      envMissing: string[];
      projectId?: string;
      projectName?: string;
      connected: boolean;
      connectedAccounts: Array<Record<string, unknown>>;
    }>(`/clarity/setup/${organizationId}`, { token }),

  connectClarityFromEnv: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/clarity/connect-env/${organizationId}`, {
      method: 'POST',
      token,
    }),

  getReportSummary: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/reports/summary/${organizationId}`, { token }),

  getMonthEndSummary: (
    organizationId: string,
    token: string,
    startDate: string,
    endDate: string,
  ) =>
    request<Record<string, unknown>>(
      `/reports/month-end/${organizationId}?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`,
      { token },
    ),

  analyzeWithAi: (organizationId: string, token: string, connectedAccountId?: string) =>
    request<Record<string, unknown>>(
      `/ai/analyze/${organizationId}${connectedAccountId ? `?connectedAccountId=${connectedAccountId}` : ''}`,
      { method: 'POST', token },
    ),

  analyzeRevenueWithAi: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/ai/revenue-analyze/${organizationId}`, {
      method: 'POST',
      token,
    }),

  getAiInsights: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/ai/insights/${organizationId}`, { token }),

  analyzeWithRole: (organizationId: string, token: string, role: 'marketing' | 'revenue' | 'ops') =>
    request<Record<string, unknown>>(`/ai/analyst/${organizationId}?role=${role}`, {
      method: 'POST',
      token,
    }),

  getDataQualityReport: (organizationId: string, token: string) =>
    request<Record<string, unknown> | null>(`/data-quality/${organizationId}`, { token }),

  runDataQualityCheck: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/data-quality/${organizationId}/run`, {
      method: 'POST',
      token,
    }),

  getAlerts: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/alerts/events/${organizationId}`, { token }),

  analyticsQuery: (path: string, organizationId: string, token: string, params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params)}` : '';
    return request<Record<string, unknown>>(`/analytics/${path}/${organizationId}${qs}`, { token });
  },

  getNotifications: (organizationId: string, token: string, unreadOnly?: boolean) =>
    request<Array<Record<string, unknown>>>(
      `/notifications/${organizationId}${unreadOnly ? '?unreadOnly=true' : ''}`,
      { token },
    ),

  markNotificationRead: (id: string, token: string) =>
    request<Record<string, unknown>>(`/notifications/${id}/read`, { method: 'PATCH', token }),

  markAllNotificationsRead: (organizationId: string, token: string) =>
    request<{ updated: boolean }>(`/notifications/${organizationId}/read-all`, { method: 'POST', token }),

  deleteNotification: (id: string, token: string) =>
    request<{ deleted: boolean }>(`/notifications/${id}`, { method: 'DELETE', token }),

  sendAiChat: (organizationId: string, message: string, token: string) =>
    request<Record<string, unknown>>(`/ai-chat/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify({ message }),
      token,
    }),

  getAiChatHistory: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/ai-chat/${organizationId}/history`, { token }),

  getHealthScore: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/health-score/${organizationId}`, { token }),

  getScheduledReports: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/scheduled-reports/${organizationId}`, { token }),

  createScheduledReport: (
    organizationId: string,
    token: string,
    data: { name: string; frequency: string; format: string; email: string },
  ) =>
    request<Record<string, unknown>>(`/scheduled-reports/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  toggleScheduledReport: (reportId: string, token: string) =>
    request<Record<string, unknown>>(`/scheduled-reports/${reportId}/toggle`, { method: 'PATCH', token }),

  deleteScheduledReport: (reportId: string, token: string) =>
    request<{ deleted: boolean }>(`/scheduled-reports/${reportId}`, { method: 'DELETE', token }),

  getBranding: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/white-label/${organizationId}`, { token }),

  updateBranding: (organizationId: string, token: string, data: Record<string, string>) =>
    request<Record<string, unknown>>(`/white-label/${organizationId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
      token,
    }),

  getWebhooks: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/webhooks/${organizationId}`, { token }),

  createWebhook: (
    organizationId: string,
    token: string,
    data: { name: string; url: string; events: string[] },
  ) =>
    request<Record<string, unknown>>(`/webhooks/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(data),
      token,
    }),

  toggleWebhook: (webhookId: string, token: string) =>
    request<Record<string, unknown>>(`/webhooks/${webhookId}/toggle`, { method: 'PATCH', token }),

  deleteWebhook: (webhookId: string, token: string) =>
    request<{ deleted: boolean }>(`/webhooks/${webhookId}`, { method: 'DELETE', token }),

  getAuditLogs: (organizationId: string, token: string, params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params)}` : '';
    return request<Record<string, unknown>>(`/audit/${organizationId}${qs}`, { token });
  },

  getAuditLogDetail: (organizationId: string, logId: string, token: string) =>
    request<Record<string, unknown>>(`/audit/${organizationId}/${logId}`, { token }),

  getJobsDashboard: (token: string) =>
    request<{ queues: Array<Record<string, unknown>> }>('/enterprise/jobs', { token }),

  retryJob: (queueName: string, jobId: string, token: string) =>
    request<{ retried: boolean }>(`/enterprise/jobs/${queueName}/${jobId}/retry`, {
      method: 'POST',
      token,
    }),

  cancelJob: (queueName: string, jobId: string, token: string) =>
    request<{ cancelled: boolean }>(`/enterprise/jobs/${queueName}/${jobId}/cancel`, {
      method: 'POST',
      token,
    }),

  getSyncHistory: (organizationId: string, token: string, params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params)}` : '';
    return request<Record<string, unknown>>(`/enterprise/sync-history/${organizationId}${qs}`, { token });
  },

  getSyncDetail: (organizationId: string, syncLogId: string, token: string) =>
    request<Record<string, unknown>>(`/enterprise/sync-history/${organizationId}/${syncLogId}`, { token }),

  getApiHealth: (token: string) =>
    request<Record<string, unknown>>('/enterprise/api-health', { token }),

  getDbHealth: (token: string) =>
    request<Record<string, unknown>>('/enterprise/db-health', { token }),

  getSecurityCenter: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/enterprise/security/${organizationId}`, { token }),

  getAppLogs: (token: string, params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params)}` : '';
    return request<Record<string, unknown>>(`/enterprise/logs${qs}`, { token });
  },

  getErrors: (token: string, params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params)}` : '';
    return request<Record<string, unknown>>(`/enterprise/errors${qs}`, { token });
  },

  updateErrorStatus: (id: string, status: string, token: string) =>
    request<Record<string, unknown>>(`/enterprise/errors/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
      token,
    }),

  getPerformanceMetrics: (token: string) =>
    request<Record<string, unknown>>('/enterprise/performance', { token }),

  createBackup: (token: string, organizationId?: string) =>
    request<Record<string, unknown>>('/enterprise/backup', {
      method: 'POST',
      body: JSON.stringify({ organizationId }),
      token,
    }),

  getBackupHistory: (token: string, organizationId?: string) => {
    const qs = organizationId ? `?organizationId=${organizationId}` : '';
    return request<Array<Record<string, unknown>>>(`/enterprise/backup/history${qs}`, { token });
  },

  restoreBackup: (backupId: string, token: string) =>
    request<Record<string, unknown>>(`/enterprise/backup/${backupId}/restore`, {
      method: 'POST',
      token,
    }),

  getProductionInfo: (token: string) =>
    request<Record<string, unknown>>('/enterprise/production', { token }),

  getCacheConfig: (token: string) =>
    request<{ ttlSeconds: number }>('/enterprise/cache/config', { token }),

  exportKeywords: (organizationId: string, token: string, format: 'csv' | 'excel', params?: Record<string, string>) => {
    const qs = new URLSearchParams({ format, ...params });
    return downloadFile(`/analytics/keywords/${organizationId}/export?${qs}`, token, `keywords.${format === 'excel' ? 'xlsx' : 'csv'}`);
  },

  health: () =>
    request<{ status: string; demoDataEnabled?: boolean }>('/health'),

  listPersons: (organizationId: string, token: string, params?: { search?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    const query = qs.toString();
    return request<{
      items: Array<Record<string, unknown>>;
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/journey/persons/${organizationId}${query ? `?${query}` : ''}`, { token });
  },

  getPersonJourney: (personId: string, token: string) =>
    request<{
      person: Record<string, unknown>;
      canonicalAttribution?: Record<string, unknown> | null;
      timeline: Array<Record<string, unknown>>;
      quotes: Array<Record<string, unknown>>;
      stats: Record<string, unknown>;
    }>(`/journey/person/${personId}`, { token }),

  getMatchingCenter: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/smart-matching/center/${organizationId}`, { token }),

  getPersonMatchDetail: (personId: string, token: string) =>
    request<Record<string, unknown>>(`/smart-matching/person/${personId}`, { token }),

  backfillPersonAttribution: (organizationId: string, token: string) =>
    request<{ organizationId: string; candidates: number; updated: number; syncedAt: string }>(
      `/identity/backfill-attribution/${organizationId}`,
      { method: 'POST', token },
    ),

  backfillTimeline: (organizationId: string, token: string) =>
    request<{
      organizationId: string;
      touchpointsProcessed: number;
      callLogsProcessed: number;
      totalEntries: number;
      syncedAt: string;
    }>(`/timeline/backfill/${organizationId}`, { method: 'POST', token }),

  getRevenueSummary: (organizationId: string, token: string, days = 30) =>
    request<Record<string, unknown>>(`/revenue/summary/${organizationId}?days=${days}`, { token }),

  getEnterpriseAttributionOverview: (organizationId: string, token: string) =>
    request<{
      source: string;
      visitors: number;
      sessions: number;
      leads: number;
      quotes: number;
      payments: number;
      revenue: number;
      conversionRate: number;
      averageConfidence: number;
      offlineConversionSuccess: number;
    }>(`/analytics/enterprise/overview/${organizationId}`, { token }),

  getChannelAttribution: (organizationId: string, token: string, days = 30) =>
    request<Record<string, unknown>>(`/revenue/attribution/${organizationId}?days=${days}`, { token }),

  getDrilldownCampaigns: (organizationId: string, token: string) =>
    request<Array<{ campaign: string; touchpoints: number; persons: number; revenue: number }>>(
      `/analytics/drilldown/${organizationId}/campaigns`,
      { token },
    ),

  getDrilldownKeywords: (organizationId: string, token: string, campaign: string) =>
    request<Array<{ keyword: string; touchpoints: number; persons: number; revenue: number }>>(
      `/analytics/drilldown/${organizationId}/campaigns/${encodeURIComponent(campaign)}/keywords`,
      { token },
    ),

  getDrilldownPersons: (organizationId: string, token: string, campaign: string, keyword: string) =>
    request<Array<{ personId: string; email: string | null; phone: string | null; quotes: number; payments: number; offlineConversions: number; revenue: number }>>(
      `/analytics/drilldown/${organizationId}/campaigns/${encodeURIComponent(campaign)}/keywords/${encodeURIComponent(keyword)}/persons`,
      { token },
    ),

  getDrilldownPersonDetail: (organizationId: string, token: string, personId: string) =>
    request<Record<string, unknown>>(`/analytics/drilldown/${organizationId}/persons/${personId}`, { token }),

  getPersonAttribution: (personId: string, token: string) =>
    request<Record<string, unknown>>(`/revenue/attribution/person/${personId}`, { token }),

  listQuotes: (organizationId: string, token: string, status?: string) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return request<{ items: Array<Record<string, unknown>>; summary: Array<Record<string, unknown>> }>(
      `/quotes/${organizationId}${qs}`,
      { token },
    );
  },

  getQuotesSetup: (organizationId: string, token: string) =>
    request<{
      configured: boolean;
      provider?: string;
      baseUrl?: string;
      quotesPath?: string;
      hasToken: boolean;
      authMode?: string;
      setupHint?: string;
      bitrix24?: { configured: boolean; webhookUrl?: string; syncDeals?: boolean };
    }>(`/quotes/setup/${organizationId}`, { token }),

  syncQuotes: (organizationId: string, token: string) =>
    request<{ processed: number; created: number; updated: number; matched: number; message?: string }>(
      `/quotes/sync/${organizationId}`,
      { method: 'POST', token },
    ),

  syncQuotesFromBitrix: (organizationId: string, token: string) =>
    request<{ processed: number; created: number; updated: number; matched: number; message?: string }>(
      `/quotes/sync-bitrix/${organizationId}`,
      { method: 'POST', token },
    ),

  syncBitrixContacts: (organizationId: string, token: string) =>
    request<{ matched: number; created: number }>(`/bitrix24/sync-contacts/${organizationId}`, {
      method: 'POST',
      token,
    }),

  getEmailIngestionSetup: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/email-ingestion/setup/${organizationId}`, { token }),

  syncEmailInbox: (organizationId: string, token: string) =>
    request<{ fetched: number; processed: number; skipped: number; failed: number; message?: string }>(
      `/email-ingestion/sync/${organizationId}`,
      { method: 'POST', token },
    ),

  ingestRawFormEmail: (
    organizationId: string,
    token: string,
    body: { body: string; subject?: string; fromAddress?: string; parserId?: string },
  ) =>
    request<Record<string, unknown>>(`/email-ingestion/ingest-raw/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(body),
      token,
    }),

  listEmailMessages: (organizationId: string, token: string, limit = 20) =>
    request<{ items: Array<Record<string, unknown>>; stats: Array<Record<string, unknown>> }>(
      `/email-ingestion/messages/${organizationId}?limit=${limit}`,
      { token },
    ),

  importQuotesCsv: (organizationId: string, csv: string, token: string) =>
    request<{ processed: number; created: number; updated: number; matched: number }>(
      `/quotes/import-csv/${organizationId}`,
      { method: 'POST', body: JSON.stringify({ csv }), token },
    ),

  listPayments: (organizationId: string, token: string, status?: string) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return request<{ items: Array<Record<string, unknown>>; summary: Array<Record<string, unknown>> }>(
      `/payments/${organizationId}${qs}`,
      { token },
    );
  },

  getPaymentsSetup: (organizationId: string, token: string) =>
    request<{ configured: boolean; baseUrl?: string; paymentsPath?: string; hasToken: boolean }>(
      `/payments/setup/${organizationId}`,
      { token },
    ),

  syncPayments: (organizationId: string, token: string) =>
    request<{ processed: number; created: number; updated: number; matched: number }>(
      `/payments/sync/${organizationId}`,
      { method: 'POST', token },
    ),

  importPaymentsCsv: (organizationId: string, csv: string, token: string) =>
    request<{ processed: number; created: number; updated: number; matched: number }>(
      `/payments/import-csv/${organizationId}`,
      { method: 'POST', body: JSON.stringify({ csv }), token },
    ),

  getCallStats: (organizationId: string, token: string, days = 30) =>
    request<Record<string, unknown>>(`/calls/stats/${organizationId}?days=${days}`, { token }),

  ingestEvent: (organizationId: string, payload: Record<string, unknown>, token: string) =>
    request<Record<string, unknown>>(`/events/${organizationId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
      token,
    }),

  listRecentEvents: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/events/${organizationId}`, { token }),

  getGoogleLinkUrl: (organizationId: string, token: string) =>
    request<{ url: string }>(`/auth/google/link-url?organizationId=${organizationId}`, { token }),

  syncOrganizationSources: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/sync/organization/${organizationId}`, { method: 'POST', token }),

  getMonitorDashboard: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/dashboard`, { token }),

  getMonitorSites: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/monitor/${organizationId}/sites`, { token }),

  createMonitorSite: (organizationId: string, url: string, token: string, name?: string) => {
    if (!organizationId?.trim()) {
      return Promise.reject(new Error('Organizasyon seçilmedi.'));
    }
    return request<Record<string, unknown>>(`/monitor/${organizationId}/sites`, {
      method: 'POST',
      body: JSON.stringify({ url, name }),
      token,
    });
  },

  getMonitorSite: (organizationId: string, siteId: string, token: string) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/sites/${siteId}`, { token }),

  linkMonitorAccounts: (
    organizationId: string,
    siteId: string,
    token: string,
    accounts: { connectedAccountId?: string; ga4AccountId?: string },
  ) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/sites/${siteId}/accounts`, {
      method: 'PATCH',
      body: JSON.stringify(accounts),
      token,
    }),

  startMonitorSite: (organizationId: string, siteId: string, token: string) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/sites/${siteId}/start`, {
      method: 'POST',
      token,
    }),

  checkMonitorSite: (organizationId: string, siteId: string, token: string) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/sites/${siteId}/check`, {
      method: 'POST',
      token,
    }),

  checkAllMonitorSites: (organizationId: string, token: string) =>
    request<{
      sitesChecked: number;
      queued?: boolean;
      message?: string;
      results?: Array<Record<string, unknown>>;
    }>(`/monitor/${organizationId}/check-all`, {
      method: 'POST',
      token,
    }),

  discoverMonitorSite: (organizationId: string, siteId: string, token: string) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/sites/${siteId}/discover`, {
      method: 'POST',
      token,
    }),

  deleteMonitorSite: (organizationId: string, siteId: string, token: string) =>
    request<{ deleted: boolean }>(`/monitor/${organizationId}/sites/${siteId}`, {
      method: 'DELETE',
      token,
    }),

  getMonitorChecks: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/monitor/${organizationId}/checks`, { token }),

  getMonitorAudit: (organizationId: string, token: string) =>
    request<{
      runs: Array<Record<string, unknown>>;
      aggregate: { success: number; warning: number; critical: number; skipped: number; total: number };
      generatedAt: string;
    }>(`/monitor/${organizationId}/audit`, { token }),

  getMonitorAlerts: (organizationId: string, token: string) =>
    request<{ active: Array<Record<string, unknown>>; resolved: Array<Record<string, unknown>>; reconciledAt?: string }>(
      `/monitor/${organizationId}/alerts`,
      { token },
    ),

  getMonitorReports: (organizationId: string, token: string, siteId?: string) =>
    request<Array<Record<string, unknown>>>(
      siteId ? `/monitor/${organizationId}/sites/${siteId}/reports` : `/monitor/${organizationId}/reports`,
      { token },
    ),

  resolveMonitorAlert: (organizationId: string, alertId: string, token: string) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/alerts/${alertId}/resolve`, {
      method: 'PATCH',
      token,
    }),

  getMonitorLandingSummary: (organizationId: string, token: string) =>
    request<{ pages: Array<Record<string, unknown>>; refreshedAt?: string }>(
      `/monitor/${organizationId}/landing-pages`,
      { token },
    ),

  getMonitorTags: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/monitor/${organizationId}/tags`, { token }),

  getMonitorConversions: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/monitor/${organizationId}/conversions`, { token }),

  getMonitorCharts: (organizationId: string, period: string, token: string) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/charts/${period}`, { token }),

  getMonitorAdsAccounts: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/monitor/${organizationId}/ads-accounts`, { token }),

  getMonitorGa4Accounts: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/monitor/${organizationId}/ga4-accounts`, { token }),

  testMonitorNotification: (organizationId: string, token: string) =>
    request<Record<string, unknown>>(`/monitor/${organizationId}/notifications/test`, {
      method: 'POST',
      token,
    }),

  getMonitorTelegramConfig: (organizationId: string, token: string) =>
    request<{
      enabled: boolean;
      chatId: string;
      botConfigured: boolean;
      globallyEnabled: boolean;
      configured: boolean;
    }>(`/monitor/${organizationId}/telegram`, { token }),

  updateMonitorTelegramConfig: (
    organizationId: string,
    token: string,
    body: { chatId?: string; enabled?: boolean },
  ) =>
    request<{ enabled: boolean; chatId: string; configured: boolean }>(
      `/monitor/${organizationId}/telegram`,
      { method: 'PATCH', token, body },
    ),

  testMonitorTelegram: (organizationId: string, token: string) =>
    request<{ sent: boolean; error?: string }>(`/monitor/${organizationId}/telegram/test`, {
      method: 'POST',
      token,
    }),

  getMonitorTagComparison: (organizationId: string, token: string) =>
    request<Array<Record<string, unknown>>>(`/monitor/${organizationId}/tags/comparison`, { token }),

  getMonitorScreenshotBlob: async (organizationId: string, checkId: string, token: string) => {
    const response = await fetch(
      `${getApiUrl()}/monitor/${organizationId}/checks/${checkId}/screenshot`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) {
      throw new ApiError('Screenshot yüklenemedi', response.status);
    }
    return response.blob();
  },
};

export function getGoogleAuthUrl(): string {
  return `${getApiUrl()}/auth/google`;
}
