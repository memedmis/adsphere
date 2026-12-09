export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  AGENCY = 'AGENCY',
  CLIENT = 'CLIENT',
  VIEWER = 'VIEWER',
}

export enum IntegrationProvider {
  GOOGLE_ADS = 'GOOGLE_ADS',
  GA4 = 'GA4',
  SEARCH_CONSOLE = 'SEARCH_CONSOLE',
  META_ADS = 'META_ADS',
  CLARITY = 'CLARITY',
}

export enum ConnectionStatus {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  REVOKED = 'REVOKED',
  ERROR = 'ERROR',
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  avatarUrl?: string | null;
  language: string;
  timezone: string;
  theme: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DashboardMetrics {
  totalSpend: number;
  totalClicks: number;
  totalImpressions: number;
  ctr: number;
  cpc: number;
  cpm: number;
  conversions: number;
  costPerConversion: number;
  roas?: number;
  revenue?: number;
  activeCampaigns: number;
  pausedCampaigns: number;
  rejectedAds: number;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  type: string;
}
