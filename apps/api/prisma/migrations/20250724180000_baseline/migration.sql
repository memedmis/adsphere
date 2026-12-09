-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'AGENCY', 'CLIENT', 'VIEWER');

-- CreateEnum
CREATE TYPE "OrganizationType" AS ENUM ('AGENCY', 'CLIENT');

-- CreateEnum
CREATE TYPE "IntegrationProvider" AS ENUM ('GOOGLE_ADS', 'GA4', 'SEARCH_CONSOLE', 'META_ADS', 'CLARITY', 'YANDEX_METRICA', 'QUOTE_SYSTEM', 'PAYMENT_API', 'EMAIL_INBOX');

-- CreateEnum
CREATE TYPE "EventSource" AS ENUM ('GOOGLE_ADS', 'GA4', 'SEARCH_CONSOLE', 'META_ADS', 'CLARITY', 'YANDEX_METRICA', 'WEBSITE', 'GTM', 'WHATSAPP', 'PHONE', 'FORM', 'EMAIL', 'QUOTE_SYSTEM', 'PAYMENT_API', 'MANUAL');

-- CreateEnum
CREATE TYPE "MarketingEventType" AS ENUM ('AD_CLICK', 'SESSION_START', 'PAGE_VIEW', 'SCROLL', 'CTA_CLICK', 'WHATSAPP_CLICK', 'PHONE_CLICK', 'FORM_START', 'FORM_SUBMIT', 'LEAD_CREATED', 'QUOTE_CREATED', 'QUOTE_UPDATED', 'QUOTE_APPROVED', 'QUOTE_REJECTED', 'QUOTE_CANCELLED', 'PAYMENT_RECEIVED', 'CUSTOM');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'COMPLETED', 'REFUNDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "IdentityType" AS ENUM ('PHONE', 'EMAIL', 'CRM_ID', 'CUSTOMER_ID', 'GCLID', 'YCLID', 'FBCLID', 'GA4_SESSION', 'METRICA_VISITOR', 'METRICA_SESSION', 'FINGERPRINT', 'IP_ADDRESS');

-- CreateEnum
CREATE TYPE "MatchConfidence" AS ENUM ('EXACT', 'HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "TimelineEntryKind" AS ENUM ('MARKETING', 'CALL', 'QUOTE', 'PAYMENT', 'APPOINTMENT', 'TREATMENT');

-- CreateEnum
CREATE TYPE "EmailParseStatus" AS ENUM ('PENDING', 'PARSED', 'FAILED', 'SKIPPED', 'DUPLICATE');

-- CreateEnum
CREATE TYPE "ConnectionStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'REVOKED', 'ERROR');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('LOGIN', 'LOGOUT', 'REGISTER', 'PASSWORD_RESET', 'PASSWORD_CHANGE', 'TWO_FACTOR_ENABLE', 'TWO_FACTOR_DISABLE', 'GOOGLE_CONNECT', 'GOOGLE_DISCONNECT', 'GA4_CONNECT', 'SEARCH_CONSOLE_CONNECT', 'META_CONNECT', 'CLARITY_CONNECT', 'METRICA_CONNECT', 'ACCOUNT_CREATE', 'ACCOUNT_UPDATE', 'ACCOUNT_DELETE', 'SYNC_START', 'SYNC_COMPLETE', 'SYNC_ERROR');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('CTR_DROP', 'CPC_INCREASE', 'SPEND_INCREASE', 'BUDGET_EXHAUSTED', 'CAMPAIGN_PAUSED', 'CONVERSIONS_DROP');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('CTR_DROP', 'CPC_INCREASE', 'SPEND_INCREASE', 'CAMPAIGN_PAUSED', 'SYNC_COMPLETED', 'SYNC_FAILED', 'BUDGET_FINISHED', 'AI_REPORT_READY');

-- CreateEnum
CREATE TYPE "WebhookEventType" AS ENUM ('CAMPAIGN_SYNC', 'REPORT_GENERATED', 'ALERT_TRIGGERED', 'USER_LOGIN', 'AI_COMPLETED');

-- CreateEnum
CREATE TYPE "ReportScheduleFrequency" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "ReportFormat" AS ENUM ('CSV', 'EXCEL', 'PDF');

-- CreateEnum
CREATE TYPE "LogCategory" AS ENUM ('API', 'CRON', 'QUEUE', 'SYNC', 'AI', 'WEBHOOK');

-- CreateEnum
CREATE TYPE "ErrorSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ErrorStatus" AS ENUM ('OPEN', 'RESOLVED', 'IGNORED');

-- CreateEnum
CREATE TYPE "BackupType" AS ENUM ('DATABASE', 'SETTINGS', 'MANUAL', 'SCHEDULED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CLIENT',
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false,
    "twoFactorSecret" TEXT,
    "googleId" TEXT,
    "avatarUrl" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "theme" TEXT NOT NULL DEFAULT 'system',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "userAgent" TEXT,
    "ipAddress" TEXT,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "type" "OrganizationType" NOT NULL DEFAULT 'CLIENT',
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'VIEWER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connected_accounts" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" "IntegrationProvider" NOT NULL,
    "externalAccountId" TEXT,
    "accountName" TEXT,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT,
    "tokenExpiresAt" TIMESTAMP(3),
    "metadata" JSONB,
    "status" "ConnectionStatus" NOT NULL DEFAULT 'ACTIVE',
    "lastSyncAt" TIMESTAMP(3),
    "lastSyncError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "connected_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "organizationId" TEXT,
    "action" "AuditAction" NOT NULL,
    "resource" TEXT,
    "resourceId" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "oldValue" JSONB,
    "newValue" JSONB,
    "os" TEXT,
    "country" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_logs" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT,
    "organizationId" TEXT,
    "provider" TEXT,
    "status" TEXT NOT NULL,
    "recordsProcessed" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "durationMs" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "metadata" JSONB,

    CONSTRAINT "sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_checkpoints" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" "IntegrationProvider" NOT NULL,
    "scopeKey" TEXT NOT NULL DEFAULT 'default',
    "cursor" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sync_checkpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_ads_campaigns" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "budget" DOUBLE PRECISION,
    "budgetType" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "advertisingChannel" TEXT,
    "impressions" BIGINT NOT NULL DEFAULT 0,
    "clicks" BIGINT NOT NULL DEFAULT 0,
    "costMicros" BIGINT NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversionValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "averageCpc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "google_ads_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_ads_keywords" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "adGroupId" TEXT NOT NULL,
    "keywordId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "matchType" TEXT,
    "status" TEXT,
    "qualityScore" INTEGER,
    "impressions" BIGINT NOT NULL DEFAULT 0,
    "clicks" BIGINT NOT NULL DEFAULT 0,
    "costMicros" BIGINT NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "averageCpc" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "landingPageUrl" TEXT,
    "impressionShare" DOUBLE PRECISION,
    "topImpressionRate" DOUBLE PRECISION,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "google_ads_keywords_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ga4_daily_metrics" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "users" INTEGER NOT NULL DEFAULT 0,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "pageViews" INTEGER NOT NULL DEFAULT 0,
    "bounceRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgEngagementTime" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ga4_daily_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ga4_traffic_sources" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "medium" TEXT NOT NULL,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "users" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ga4_traffic_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_console_queries" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "position" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "search_console_queries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meta_campaign_insights" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "campaignName" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reach" INTEGER NOT NULL DEFAULT 0,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "cpm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "frequency" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "leads" INTEGER NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meta_campaign_insights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clarity_daily_metrics" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "deadClicks" INTEGER NOT NULL DEFAULT 0,
    "rageClicks" INTEGER NOT NULL DEFAULT 0,
    "quickBacks" INTEGER NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clarity_daily_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "metrica_daily_metrics" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "visits" INTEGER NOT NULL DEFAULT 0,
    "users" INTEGER NOT NULL DEFAULT 0,
    "pageviews" INTEGER NOT NULL DEFAULT 0,
    "bounceRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "pageDepth" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgVisitDurationSeconds" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "goalReaches" INTEGER NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "metrica_daily_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_rules" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "connectedAccountId" TEXT,
    "type" "AlertType" NOT NULL,
    "threshold" DOUBLE PRECISION NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alert_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_events" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "currentValue" DOUBLE PRECISION,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alert_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_insights" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "connectedAccountId" TEXT,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "insightType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_insights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ga4_landing_page_metrics" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "pagePath" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'all',
    "campaign" TEXT NOT NULL DEFAULT 'all',
    "device" TEXT NOT NULL DEFAULT 'all',
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "users" INTEGER NOT NULL DEFAULT 0,
    "bounceRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgEngagementTime" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "scrollPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctaClicks" INTEGER NOT NULL DEFAULT 0,
    "whatsappClicks" INTEGER NOT NULL DEFAULT 0,
    "formSubmits" INTEGER NOT NULL DEFAULT 0,
    "phoneClicks" INTEGER NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversionRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ga4_landing_page_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ga4_utm_metrics" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "utmSource" TEXT NOT NULL DEFAULT '(direct)',
    "utmMedium" TEXT NOT NULL DEFAULT '(none)',
    "utmCampaign" TEXT NOT NULL DEFAULT '(not set)',
    "utmContent" TEXT NOT NULL DEFAULT '(not set)',
    "utmTerm" TEXT NOT NULL DEFAULT '(not set)',
    "gclid" TEXT NOT NULL DEFAULT '',
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "users" INTEGER NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ga4_utm_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_ads_device_metrics" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "device" TEXT NOT NULL,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "cpa" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "bounceRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "google_ads_device_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_ads_country_metrics" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "countryName" TEXT NOT NULL,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "revenue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "google_ads_country_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "google_ads_hourly_metrics" (
    "id" TEXT NOT NULL,
    "connectedAccountId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "hour" INTEGER NOT NULL,
    "spend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "ctr" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conversions" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "google_ads_hourly_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_chat_messages" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduled_reports" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "frequency" "ReportScheduleFrequency" NOT NULL,
    "format" "ReportFormat" NOT NULL,
    "email" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scheduled_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_branding" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "logoUrl" TEXT,
    "faviconUrl" TEXT,
    "primaryColor" TEXT NOT NULL DEFAULT '#18181b',
    "loginTitle" TEXT,
    "loginSubtitle" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_branding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhooks" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "events" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "webhooks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_deliveries" (
    "id" TEXT NOT NULL,
    "webhookId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "statusCode" INTEGER,
    "responseBody" TEXT,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_logs" (
    "id" TEXT NOT NULL,
    "category" "LogCategory" NOT NULL,
    "level" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "context" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "error_logs" (
    "id" TEXT NOT NULL,
    "route" TEXT,
    "method" TEXT,
    "userId" TEXT,
    "message" TEXT NOT NULL,
    "stackTrace" TEXT,
    "severity" "ErrorSeverity" NOT NULL DEFAULT 'MEDIUM',
    "status" "ErrorStatus" NOT NULL DEFAULT 'OPEN',
    "request" JSONB,
    "response" JSONB,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "failed_login_attempts" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "country" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "failed_login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_health_snapshots" (
    "id" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "latencyMs" INTEGER NOT NULL,
    "statusCode" INTEGER,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_health_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_metrics" (
    "id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "memoryMb" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "performance_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backup_records" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT,
    "type" "BackupType" NOT NULL,
    "filename" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backup_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persons" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "displayName" TEXT,
    "primaryPhone" TEXT,
    "primaryEmail" TEXT,
    "externalContactId" TEXT,
    "firstSeenAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "totalQuoteAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalApprovedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalPaidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "firstTouchAt" TIMESTAMP(3),
    "firstTouchSource" "EventSource",
    "firstUtmSource" TEXT,
    "firstUtmMedium" TEXT,
    "firstUtmCampaign" TEXT,
    "firstUtmContent" TEXT,
    "firstUtmTerm" TEXT,
    "firstGclid" TEXT,
    "firstYclid" TEXT,
    "firstFbclid" TEXT,
    "firstLandingUrl" TEXT,
    "firstReferrer" TEXT,
    "gaClientId" TEXT,
    "lastGaSessionId" TEXT,
    "attributionSyncedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "persons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity_links" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "type" "IdentityType" NOT NULL,
    "value" TEXT NOT NULL,
    "confidence" "MatchConfidence" NOT NULL DEFAULT 'EXACT',
    "source" "EventSource",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "identity_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_events" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "source" "EventSource" NOT NULL,
    "eventType" "MarketingEventType" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "sessionId" TEXT,
    "visitorId" TEXT,
    "gclid" TEXT,
    "yclid" TEXT,
    "fbclid" TEXT,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "utmContent" TEXT,
    "utmTerm" TEXT,
    "landingUrl" TEXT,
    "referrer" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "payload" JSONB,
    "matchConfidence" "MatchConfidence",
    "ingestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "touchpoints" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "marketingEventId" TEXT,
    "quoteId" TEXT,
    "paymentId" TEXT,
    "source" "EventSource" NOT NULL,
    "eventType" "MarketingEventType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "touchpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timeline_entries" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "kind" "TimelineEntryKind" NOT NULL,
    "source" "EventSource" NOT NULL,
    "eventType" "MarketingEventType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "marketingEventId" TEXT,
    "touchpointId" TEXT,
    "callLogId" TEXT,
    "quoteId" TEXT,
    "paymentId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timeline_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "externalQuoteId" TEXT NOT NULL,
    "externalContactId" TEXT,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "offering" TEXT,
    "lineItem" TEXT,
    "doctor" TEXT,
    "coordinator" TEXT,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "discount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "QuoteStatus" NOT NULL DEFAULT 'PENDING',
    "cancelReason" TEXT,
    "quotedAt" TIMESTAMP(3) NOT NULL,
    "sourceUpdatedAt" TIMESTAMP(3),
    "rawPayload" JSONB,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_line_items" (
    "id" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "quote_line_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "quoteId" TEXT,
    "externalPaymentId" TEXT NOT NULL,
    "externalContactId" TEXT,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "offering" TEXT,
    "doctor" TEXT,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'TRY',
    "status" "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
    "paymentMethod" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "sourceUpdatedAt" TIMESTAMP(3),
    "rawPayload" JSONB,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_logs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "externalCallId" TEXT,
    "phone" TEXT NOT NULL,
    "callerPhone" TEXT,
    "direction" TEXT NOT NULL DEFAULT 'inbound',
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "answered" BOOLEAN NOT NULL DEFAULT false,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "landingUrl" TEXT,
    "trackingNumber" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "call_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_messages" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "subject" TEXT,
    "fromAddress" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "rawBody" TEXT NOT NULL,
    "textBody" TEXT,
    "htmlBody" TEXT,
    "parsedPayload" JSONB,
    "parserId" TEXT,
    "parseStatus" "EmailParseStatus" NOT NULL DEFAULT 'PENDING',
    "personId" TEXT,
    "marketingEventId" TEXT,
    "errorMessage" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_key" ON "refresh_tokens"("token");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");

-- CreateIndex
CREATE INDEX "refresh_tokens_token_idx" ON "refresh_tokens"("token");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_key" ON "password_reset_tokens"("token");

-- CreateIndex
CREATE INDEX "password_reset_tokens_userId_idx" ON "password_reset_tokens"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE INDEX "organizations_parentId_idx" ON "organizations"("parentId");

-- CreateIndex
CREATE INDEX "organization_members_userId_idx" ON "organization_members"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_organizationId_userId_key" ON "organization_members"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "connected_accounts_organizationId_idx" ON "connected_accounts"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "connected_accounts_organizationId_provider_externalAccountI_key" ON "connected_accounts"("organizationId", "provider", "externalAccountId");

-- CreateIndex
CREATE INDEX "audit_logs_userId_idx" ON "audit_logs"("userId");

-- CreateIndex
CREATE INDEX "audit_logs_organizationId_idx" ON "audit_logs"("organizationId");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "sync_logs_connectedAccountId_idx" ON "sync_logs"("connectedAccountId");

-- CreateIndex
CREATE INDEX "sync_logs_organizationId_idx" ON "sync_logs"("organizationId");

-- CreateIndex
CREATE INDEX "sync_logs_startedAt_idx" ON "sync_logs"("startedAt");

-- CreateIndex
CREATE INDEX "sync_logs_status_idx" ON "sync_logs"("status");

-- CreateIndex
CREATE INDEX "sync_checkpoints_organizationId_provider_idx" ON "sync_checkpoints"("organizationId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "sync_checkpoints_organizationId_provider_scopeKey_key" ON "sync_checkpoints"("organizationId", "provider", "scopeKey");

-- CreateIndex
CREATE INDEX "google_ads_campaigns_connectedAccountId_idx" ON "google_ads_campaigns"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "google_ads_campaigns_connectedAccountId_campaignId_key" ON "google_ads_campaigns"("connectedAccountId", "campaignId");

-- CreateIndex
CREATE INDEX "google_ads_keywords_connectedAccountId_idx" ON "google_ads_keywords"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "google_ads_keywords_connectedAccountId_keywordId_key" ON "google_ads_keywords"("connectedAccountId", "keywordId");

-- CreateIndex
CREATE INDEX "ga4_daily_metrics_connectedAccountId_idx" ON "ga4_daily_metrics"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "ga4_daily_metrics_connectedAccountId_date_key" ON "ga4_daily_metrics"("connectedAccountId", "date");

-- CreateIndex
CREATE INDEX "ga4_traffic_sources_connectedAccountId_idx" ON "ga4_traffic_sources"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "ga4_traffic_sources_connectedAccountId_date_source_medium_key" ON "ga4_traffic_sources"("connectedAccountId", "date", "source", "medium");

-- CreateIndex
CREATE INDEX "search_console_queries_connectedAccountId_idx" ON "search_console_queries"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "search_console_queries_connectedAccountId_date_query_key" ON "search_console_queries"("connectedAccountId", "date", "query");

-- CreateIndex
CREATE INDEX "meta_campaign_insights_connectedAccountId_idx" ON "meta_campaign_insights"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "meta_campaign_insights_connectedAccountId_campaignId_date_key" ON "meta_campaign_insights"("connectedAccountId", "campaignId", "date");

-- CreateIndex
CREATE INDEX "clarity_daily_metrics_connectedAccountId_idx" ON "clarity_daily_metrics"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "clarity_daily_metrics_connectedAccountId_date_key" ON "clarity_daily_metrics"("connectedAccountId", "date");

-- CreateIndex
CREATE INDEX "metrica_daily_metrics_connectedAccountId_idx" ON "metrica_daily_metrics"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "metrica_daily_metrics_connectedAccountId_date_key" ON "metrica_daily_metrics"("connectedAccountId", "date");

-- CreateIndex
CREATE INDEX "alert_rules_organizationId_idx" ON "alert_rules"("organizationId");

-- CreateIndex
CREATE INDEX "alert_events_ruleId_idx" ON "alert_events"("ruleId");

-- CreateIndex
CREATE INDEX "alert_events_createdAt_idx" ON "alert_events"("createdAt");

-- CreateIndex
CREATE INDEX "ai_insights_organizationId_idx" ON "ai_insights"("organizationId");

-- CreateIndex
CREATE INDEX "ai_insights_createdAt_idx" ON "ai_insights"("createdAt");

-- CreateIndex
CREATE INDEX "ga4_landing_page_metrics_connectedAccountId_idx" ON "ga4_landing_page_metrics"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "ga4_landing_page_metrics_connectedAccountId_date_pagePath_c_key" ON "ga4_landing_page_metrics"("connectedAccountId", "date", "pagePath", "country", "campaign", "device");

-- CreateIndex
CREATE INDEX "ga4_utm_metrics_connectedAccountId_idx" ON "ga4_utm_metrics"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "ga4_utm_metrics_connectedAccountId_date_utmSource_utmMedium_key" ON "ga4_utm_metrics"("connectedAccountId", "date", "utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm", "gclid");

-- CreateIndex
CREATE INDEX "google_ads_device_metrics_connectedAccountId_idx" ON "google_ads_device_metrics"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "google_ads_device_metrics_connectedAccountId_date_device_key" ON "google_ads_device_metrics"("connectedAccountId", "date", "device");

-- CreateIndex
CREATE INDEX "google_ads_country_metrics_connectedAccountId_idx" ON "google_ads_country_metrics"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "google_ads_country_metrics_connectedAccountId_date_countryC_key" ON "google_ads_country_metrics"("connectedAccountId", "date", "countryCode");

-- CreateIndex
CREATE INDEX "google_ads_hourly_metrics_connectedAccountId_idx" ON "google_ads_hourly_metrics"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "google_ads_hourly_metrics_connectedAccountId_date_hour_key" ON "google_ads_hourly_metrics"("connectedAccountId", "date", "hour");

-- CreateIndex
CREATE INDEX "notifications_organizationId_idx" ON "notifications"("organizationId");

-- CreateIndex
CREATE INDEX "notifications_userId_idx" ON "notifications"("userId");

-- CreateIndex
CREATE INDEX "notifications_read_idx" ON "notifications"("read");

-- CreateIndex
CREATE INDEX "notifications_createdAt_idx" ON "notifications"("createdAt");

-- CreateIndex
CREATE INDEX "ai_chat_messages_organizationId_userId_idx" ON "ai_chat_messages"("organizationId", "userId");

-- CreateIndex
CREATE INDEX "ai_chat_messages_createdAt_idx" ON "ai_chat_messages"("createdAt");

-- CreateIndex
CREATE INDEX "scheduled_reports_organizationId_idx" ON "scheduled_reports"("organizationId");

-- CreateIndex
CREATE INDEX "scheduled_reports_enabled_nextRunAt_idx" ON "scheduled_reports"("enabled", "nextRunAt");

-- CreateIndex
CREATE UNIQUE INDEX "organization_branding_organizationId_key" ON "organization_branding"("organizationId");

-- CreateIndex
CREATE INDEX "webhooks_organizationId_idx" ON "webhooks"("organizationId");

-- CreateIndex
CREATE INDEX "webhook_deliveries_webhookId_idx" ON "webhook_deliveries"("webhookId");

-- CreateIndex
CREATE INDEX "webhook_deliveries_createdAt_idx" ON "webhook_deliveries"("createdAt");

-- CreateIndex
CREATE INDEX "app_logs_category_createdAt_idx" ON "app_logs"("category", "createdAt");

-- CreateIndex
CREATE INDEX "error_logs_status_idx" ON "error_logs"("status");

-- CreateIndex
CREATE INDEX "error_logs_severity_idx" ON "error_logs"("severity");

-- CreateIndex
CREATE INDEX "error_logs_createdAt_idx" ON "error_logs"("createdAt");

-- CreateIndex
CREATE INDEX "failed_login_attempts_email_idx" ON "failed_login_attempts"("email");

-- CreateIndex
CREATE INDEX "failed_login_attempts_ipAddress_idx" ON "failed_login_attempts"("ipAddress");

-- CreateIndex
CREATE INDEX "failed_login_attempts_createdAt_idx" ON "failed_login_attempts"("createdAt");

-- CreateIndex
CREATE INDEX "api_health_snapshots_service_checkedAt_idx" ON "api_health_snapshots"("service", "checkedAt");

-- CreateIndex
CREATE INDEX "performance_metrics_endpoint_idx" ON "performance_metrics"("endpoint");

-- CreateIndex
CREATE INDEX "performance_metrics_createdAt_idx" ON "performance_metrics"("createdAt");

-- CreateIndex
CREATE INDEX "backup_records_organizationId_idx" ON "backup_records"("organizationId");

-- CreateIndex
CREATE INDEX "backup_records_createdAt_idx" ON "backup_records"("createdAt");

-- CreateIndex
CREATE INDEX "persons_organizationId_idx" ON "persons"("organizationId");

-- CreateIndex
CREATE INDEX "persons_organizationId_primaryPhone_idx" ON "persons"("organizationId", "primaryPhone");

-- CreateIndex
CREATE INDEX "persons_organizationId_primaryEmail_idx" ON "persons"("organizationId", "primaryEmail");

-- CreateIndex
CREATE INDEX "persons_organizationId_externalContactId_idx" ON "persons"("organizationId", "externalContactId");

-- CreateIndex
CREATE INDEX "persons_organizationId_firstGclid_idx" ON "persons"("organizationId", "firstGclid");

-- CreateIndex
CREATE INDEX "persons_organizationId_gaClientId_idx" ON "persons"("organizationId", "gaClientId");

-- CreateIndex
CREATE INDEX "identity_links_personId_idx" ON "identity_links"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "identity_links_organizationId_type_value_key" ON "identity_links"("organizationId", "type", "value");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_occurredAt_idx" ON "marketing_events"("organizationId", "occurredAt");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_personId_occurredAt_idx" ON "marketing_events"("organizationId", "personId", "occurredAt");

-- CreateIndex
CREATE INDEX "marketing_events_personId_idx" ON "marketing_events"("personId");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_phone_idx" ON "marketing_events"("organizationId", "phone");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_email_idx" ON "marketing_events"("organizationId", "email");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_gclid_idx" ON "marketing_events"("organizationId", "gclid");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_sessionId_idx" ON "marketing_events"("organizationId", "sessionId");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_visitorId_idx" ON "marketing_events"("organizationId", "visitorId");

-- CreateIndex
CREATE INDEX "touchpoints_personId_occurredAt_idx" ON "touchpoints"("personId", "occurredAt");

-- CreateIndex
CREATE INDEX "touchpoints_organizationId_occurredAt_idx" ON "touchpoints"("organizationId", "occurredAt");

-- CreateIndex
CREATE INDEX "touchpoints_organizationId_idx" ON "touchpoints"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "timeline_entries_touchpointId_key" ON "timeline_entries"("touchpointId");

-- CreateIndex
CREATE UNIQUE INDEX "timeline_entries_callLogId_key" ON "timeline_entries"("callLogId");

-- CreateIndex
CREATE INDEX "timeline_entries_personId_occurredAt_idx" ON "timeline_entries"("personId", "occurredAt");

-- CreateIndex
CREATE INDEX "timeline_entries_organizationId_occurredAt_idx" ON "timeline_entries"("organizationId", "occurredAt");

-- CreateIndex
CREATE INDEX "timeline_entries_organizationId_idx" ON "timeline_entries"("organizationId");

-- CreateIndex
CREATE INDEX "quotes_organizationId_idx" ON "quotes"("organizationId");

-- CreateIndex
CREATE INDEX "quotes_organizationId_quotedAt_idx" ON "quotes"("organizationId", "quotedAt");

-- CreateIndex
CREATE INDEX "quotes_organizationId_status_idx" ON "quotes"("organizationId", "status");

-- CreateIndex
CREATE INDEX "quotes_personId_idx" ON "quotes"("personId");

-- CreateIndex
CREATE INDEX "quotes_organizationId_phone_idx" ON "quotes"("organizationId", "phone");

-- CreateIndex
CREATE INDEX "quotes_organizationId_email_idx" ON "quotes"("organizationId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_organizationId_externalQuoteId_key" ON "quotes"("organizationId", "externalQuoteId");

-- CreateIndex
CREATE INDEX "quote_line_items_quoteId_idx" ON "quote_line_items"("quoteId");

-- CreateIndex
CREATE INDEX "payments_organizationId_idx" ON "payments"("organizationId");

-- CreateIndex
CREATE INDEX "payments_organizationId_paidAt_idx" ON "payments"("organizationId", "paidAt");

-- CreateIndex
CREATE INDEX "payments_personId_idx" ON "payments"("personId");

-- CreateIndex
CREATE INDEX "payments_organizationId_phone_idx" ON "payments"("organizationId", "phone");

-- CreateIndex
CREATE INDEX "payments_organizationId_email_idx" ON "payments"("organizationId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "payments_organizationId_externalPaymentId_key" ON "payments"("organizationId", "externalPaymentId");

-- CreateIndex
CREATE INDEX "call_logs_organizationId_occurredAt_idx" ON "call_logs"("organizationId", "occurredAt");

-- CreateIndex
CREATE INDEX "call_logs_personId_idx" ON "call_logs"("personId");

-- CreateIndex
CREATE INDEX "call_logs_organizationId_phone_idx" ON "call_logs"("organizationId", "phone");

-- CreateIndex
CREATE INDEX "email_messages_organizationId_receivedAt_idx" ON "email_messages"("organizationId", "receivedAt");

-- CreateIndex
CREATE INDEX "email_messages_organizationId_parseStatus_idx" ON "email_messages"("organizationId", "parseStatus");

-- CreateIndex
CREATE INDEX "email_messages_personId_idx" ON "email_messages"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "email_messages_organizationId_messageId_key" ON "email_messages"("organizationId", "messageId");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connected_accounts" ADD CONSTRAINT "connected_accounts_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_logs" ADD CONSTRAINT "sync_logs_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_checkpoints" ADD CONSTRAINT "sync_checkpoints_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_events" ADD CONSTRAINT "alert_events_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "alert_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_chat_messages" ADD CONSTRAINT "ai_chat_messages_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_reports" ADD CONSTRAINT "scheduled_reports_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_branding" ADD CONSTRAINT "organization_branding_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "webhooks" ADD CONSTRAINT "webhooks_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "webhooks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persons" ADD CONSTRAINT "persons_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_links" ADD CONSTRAINT "identity_links_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_events" ADD CONSTRAINT "marketing_events_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_marketingEventId_fkey" FOREIGN KEY ("marketingEventId") REFERENCES "marketing_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_marketingEventId_fkey" FOREIGN KEY ("marketingEventId") REFERENCES "marketing_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_touchpointId_fkey" FOREIGN KEY ("touchpointId") REFERENCES "touchpoints"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_callLogId_fkey" FOREIGN KEY ("callLogId") REFERENCES "call_logs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_line_items" ADD CONSTRAINT "quote_line_items_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_messages" ADD CONSTRAINT "email_messages_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
