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
CREATE TYPE "MarketingEventType" AS ENUM ('AD_CLICK', 'SESSION_START', 'PAGE_VIEW', 'SCROLL', 'CTA_CLICK', 'WHATSAPP_CLICK', 'PHONE_CLICK', 'FORM_START', 'FORM_SUBMIT', 'LEAD_CREATED', 'QUOTE_CREATED', 'QUOTE_UPDATED', 'QUOTE_APPROVED', 'QUOTE_REJECTED', 'QUOTE_CANCELLED', 'PAYMENT_RECEIVED', 'SALE_COMPLETED', 'INVOICE_CREATED', 'OFFLINE_CONVERSION_UPLOADED', 'CUSTOM');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'COMPLETED', 'REFUNDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "IdentityType" AS ENUM ('PHONE', 'EMAIL', 'CRM_ID', 'CUSTOMER_ID', 'GCLID', 'YCLID', 'FBCLID', 'GBRAID', 'WBRAID', 'MSCLKID', 'TTCLID', 'GA_CLIENT_ID', 'VISITOR_ID', 'GA4_SESSION', 'METRICA_VISITOR', 'METRICA_SESSION', 'FINGERPRINT', 'IP_ADDRESS');

-- CreateEnum
CREATE TYPE "MatchConfidence" AS ENUM ('EXACT', 'HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "MatchEntityType" AS ENUM ('MARKETING_EVENT', 'QUOTE', 'PAYMENT', 'CALL', 'WHATSAPP', 'CRM', 'FORM', 'EMAIL');

-- CreateEnum
CREATE TYPE "MatchDecisionOutcome" AS ENUM ('MATCHED', 'NEW_PERSON', 'UNMATCHED', 'PENDING_REVIEW');

-- CreateEnum
CREATE TYPE "MatchConfidenceBand" AS ENUM ('CERTAIN', 'VERY_HIGH', 'POSSIBLE', 'LOW', 'NONE');

-- CreateEnum
CREATE TYPE "MatchSignalKind" AS ENUM ('PHONE', 'EMAIL', 'NAME_SIMILARITY', 'GCLID', 'GBRAID', 'WBRAID', 'FBCLID', 'MSCLKID', 'YCLID', 'UTM_SOURCE', 'UTM_MEDIUM', 'UTM_CAMPAIGN', 'UTM_CONTENT', 'UTM_TERM', 'LANDING_PAGE', 'SESSION_ID', 'VISITOR_ID', 'GA4_CLIENT_ID', 'FINGERPRINT', 'IP_ADDRESS', 'COUNTRY', 'LANGUAGE', 'MESSAGE_TIMING', 'CRM_ID', 'CUSTOMER_ID');

-- CreateEnum
CREATE TYPE "TimelineEntryKind" AS ENUM ('MARKETING', 'SESSION', 'LEAD', 'CALL', 'QUOTE', 'SALE', 'INVOICE', 'PAYMENT', 'OFFLINE_CONVERSION', 'APPOINTMENT', 'TREATMENT');

-- CreateEnum
CREATE TYPE "AttributionModel" AS ENUM ('FIRST_TOUCH', 'LAST_TOUCH', 'LINEAR', 'POSITION_BASED', 'TIME_DECAY');

-- CreateEnum
CREATE TYPE "AttributionSnapshotEntity" AS ENUM ('LEAD', 'QUOTE', 'SALE', 'INVOICE', 'PAYMENT');

-- CreateEnum
CREATE TYPE "OfflineConversionStatus" AS ENUM ('PENDING', 'PROCESSING', 'UPLOADED', 'RETRYING', 'FAILED', 'BLOCKED_BY_CONSENT', 'DEAD_LETTER');

-- CreateEnum
CREATE TYPE "EmailParseStatus" AS ENUM ('PENDING', 'PARSED', 'FAILED', 'SKIPPED', 'DUPLICATE');

-- CreateEnum
CREATE TYPE "ConnectionStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'REVOKED', 'ERROR');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('LOGIN', 'LOGOUT', 'REGISTER', 'PASSWORD_RESET', 'PASSWORD_CHANGE', 'TWO_FACTOR_ENABLE', 'TWO_FACTOR_DISABLE', 'GOOGLE_CONNECT', 'GOOGLE_DISCONNECT', 'GA4_CONNECT', 'SEARCH_CONSOLE_CONNECT', 'META_CONNECT', 'CLARITY_CONNECT', 'METRICA_CONNECT', 'ACCOUNT_CREATE', 'ACCOUNT_UPDATE', 'ACCOUNT_DELETE', 'SYNC_START', 'SYNC_COMPLETE', 'SYNC_ERROR', 'MONITOR_SITE_CREATE', 'MONITOR_CHECK_RUN', 'MONITOR_ALERT_RAISED', 'MONITOR_ALERT_RESOLVED', 'ENTITY_CREATE', 'ENTITY_UPDATE', 'ENTITY_DELETE', 'IDENTITY_MERGE', 'OFFLINE_CONVERSION_UPLOAD');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('CTR_DROP', 'CPC_INCREASE', 'SPEND_INCREASE', 'BUDGET_EXHAUSTED', 'CAMPAIGN_PAUSED', 'CONVERSIONS_DROP');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('CTR_DROP', 'CPC_INCREASE', 'SPEND_INCREASE', 'CAMPAIGN_PAUSED', 'SYNC_COMPLETED', 'SYNC_FAILED', 'BUDGET_FINISHED', 'AI_REPORT_READY', 'MONITOR_ALERT');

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

-- CreateEnum
CREATE TYPE "MonitorCheckStatus" AS ENUM ('SUCCESS', 'WARNING', 'ERROR');

-- CreateEnum
CREATE TYPE "MonitorHealthLevel" AS ENUM ('HEALTHY', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "MonitorCheckType" AS ENUM ('LANDING_PAGE', 'TAG_VALIDATION', 'CONSENT', 'CONVERSION', 'FULL');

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
CREATE TABLE "visitors" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "anonymousId" TEXT,
    "gaClientId" TEXT,
    "gclid" TEXT,
    "gbraid" TEXT,
    "wbraid" TEXT,
    "msclkid" TEXT,
    "fbclid" TEXT,
    "ttclid" TEXT,
    "deviceFingerprint" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "externalSessionId" TEXT,
    "visitorId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "landingPage" TEXT,
    "referrer" TEXT,
    "userAgent" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "device" TEXT,
    "ip" TEXT,
    "country" TEXT,
    "city" TEXT,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consents" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "visitorId" TEXT,
    "analyticsStorage" BOOLEAN,
    "adStorage" BOOLEAN,
    "adUserData" BOOLEAN,
    "adPersonalization" BOOLEAN,
    "consentTime" TIMESTAMP(3) NOT NULL,
    "consentVersion" TEXT NOT NULL,
    "legalBasis" TEXT,
    "region" TEXT,
    "source" TEXT,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attribution_snapshots" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "entityType" "AttributionSnapshotEntity" NOT NULL,
    "entityId" TEXT NOT NULL,
    "model" "AttributionModel" NOT NULL,
    "confidence" INTEGER NOT NULL,
    "confidenceBreakdown" JSONB,
    "firstTouch" JSONB NOT NULL,
    "lastTouch" JSONB NOT NULL,
    "credits" JSONB NOT NULL,
    "source" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "timelineEntryId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attribution_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "current_attributions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "entityType" "AttributionSnapshotEntity" NOT NULL,
    "entityId" TEXT NOT NULL,
    "model" "AttributionModel" NOT NULL,
    "confidence" INTEGER NOT NULL,
    "confidenceBreakdown" JSONB NOT NULL,
    "credits" JSONB NOT NULL,
    "algorithmVersion" INTEGER NOT NULL DEFAULT 1,
    "replayBatchId" TEXT,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "current_attributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_quality_remediations" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "checkId" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'APPLIED',
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_quality_remediations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attribution_replay_runs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "scopeParams" JSONB NOT NULL,
    "dryRun" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "updatedCount" INTEGER NOT NULL DEFAULT 0,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "conflictCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "report" JSONB,
    "triggeredBy" TEXT,

    CONSTRAINT "attribution_replay_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "domain_events" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "aggregateType" TEXT NOT NULL,
    "aggregateId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "correlationId" TEXT,
    "causationId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "domain_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "domainEventId" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feature_vectors" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "visitCount" INTEGER NOT NULL DEFAULT 0,
    "sessionCount" INTEGER NOT NULL DEFAULT 0,
    "quoteCount" INTEGER NOT NULL DEFAULT 0,
    "paymentCount" INTEGER NOT NULL DEFAULT 0,
    "averageSessionDuration" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "daysSinceFirstVisit" INTEGER NOT NULL DEFAULT 0,
    "campaignCount" INTEGER NOT NULL DEFAULT 0,
    "deviceCount" INTEGER NOT NULL DEFAULT 0,
    "predictedPurchaseProbability" DOUBLE PRECISION,
    "leadScore" DOUBLE PRECISION,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feature_vectors_pkey" PRIMARY KEY ("id")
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
    "dedupeKey" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "sessionId" TEXT,
    "visitorId" TEXT,
    "gclid" TEXT,
    "gbraid" TEXT,
    "wbraid" TEXT,
    "msclkid" TEXT,
    "ttclid" TEXT,
    "gaClientId" TEXT,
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
    "visitorId" TEXT,
    "sessionId" TEXT,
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
CREATE TABLE "offline_conversions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "quoteId" TEXT,
    "paymentId" TEXT,
    "conversionType" TEXT NOT NULL,
    "conversionTime" TIMESTAMP(3) NOT NULL,
    "conversionValue" DOUBLE PRECISION,
    "currency" TEXT,
    "gclid" TEXT,
    "enhancedData" JSONB,
    "status" "OfflineConversionStatus" NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastAttemptAt" TIMESTAMP(3),
    "nextRetryAt" TIMESTAMP(3),
    "providerStatus" TEXT,
    "providerResponse" JSONB,
    "providerError" TEXT,
    "deliveryDurationMs" INTEGER,
    "uploadedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offline_conversions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offline_conversion_deliveries" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "conversionId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'GOOGLE_ADS',
    "providerConversionId" TEXT,
    "providerRequestId" TEXT,
    "requestPayload" JSONB NOT NULL,
    "responsePayload" JSONB,
    "status" TEXT NOT NULL,
    "httpStatus" INTEGER,
    "attempt" INTEGER NOT NULL,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offline_conversion_deliveries_pkey" PRIMARY KEY ("id")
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

-- CreateTable
CREATE TABLE "match_decisions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "entityType" "MatchEntityType" NOT NULL,
    "entityId" TEXT,
    "outcome" "MatchDecisionOutcome" NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "confidenceBand" "MatchConfidenceBand" NOT NULL DEFAULT 'NONE',
    "primarySignal" "MatchSignalKind",
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "candidates" JSONB,
    "source" "EventSource",
    "occurredAt" TIMESTAMP(3),
    "aiSummary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whatsapp_conversations" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT,
    "phone" TEXT NOT NULL,
    "displayName" TEXT,
    "conversationId" TEXT,
    "chatId" TEXT,
    "firstMessageAt" TIMESTAMP(3),
    "lastMessageAt" TIMESTAMP(3),
    "tags" JSONB,
    "agentName" TEXT,
    "marketingEventId" TEXT,
    "matchDecisionId" TEXT,
    "matchScore" INTEGER,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_sites" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "healthScore" INTEGER NOT NULL DEFAULT 100,
    "status" "MonitorHealthLevel" NOT NULL DEFAULT 'HEALTHY',
    "monitoringActive" BOOLEAN NOT NULL DEFAULT false,
    "connectedAccountId" TEXT,
    "ga4AccountId" TEXT,
    "lastCheckedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monitor_sites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_landing_pages" (
    "id" TEXT NOT NULL,
    "monitorSiteId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "status" "MonitorHealthLevel" NOT NULL DEFAULT 'HEALTHY',
    "lastCheckedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monitor_landing_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_health_checks" (
    "id" TEXT NOT NULL,
    "monitorSiteId" TEXT NOT NULL,
    "landingPageId" TEXT,
    "checkType" "MonitorCheckType" NOT NULL DEFAULT 'FULL',
    "status" "MonitorCheckStatus" NOT NULL DEFAULT 'SUCCESS',
    "duration" INTEGER NOT NULL DEFAULT 0,
    "httpCode" INTEGER,
    "loadTimeMs" INTEGER,
    "issueCode" TEXT,
    "userMessage" TEXT,
    "suggestion" TEXT,
    "errors" JSONB NOT NULL DEFAULT '[]',
    "warnings" JSONB NOT NULL DEFAULT '[]',
    "checks" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monitor_health_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_alerts" (
    "id" TEXT NOT NULL,
    "monitorSiteId" TEXT NOT NULL,
    "issueCode" TEXT NOT NULL,
    "landingPageUrl" TEXT,
    "scanReportId" TEXT,
    "severity" TEXT NOT NULL DEFAULT 'WARNING',
    "title" TEXT NOT NULL,
    "userMessage" TEXT NOT NULL,
    "suggestion" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "resolvedAt" TIMESTAMP(3),
    "resolvedSource" TEXT,
    "resolutionMessage" TEXT,
    "evidence" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monitor_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_scan_reports" (
    "id" TEXT NOT NULL,
    "monitorSiteId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "pagesChecked" INTEGER NOT NULL,
    "issueCount" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "findings" JSONB NOT NULL,
    "overview" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monitor_scan_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_screenshots" (
    "id" TEXT NOT NULL,
    "healthCheckId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monitor_screenshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_tag_snapshots" (
    "id" TEXT NOT NULL,
    "monitorSiteId" TEXT NOT NULL,
    "landingPageId" TEXT,
    "hasGtm" BOOLEAN NOT NULL DEFAULT false,
    "hasGa4" BOOLEAN NOT NULL DEFAULT false,
    "hasAdsConversion" BOOLEAN NOT NULL DEFAULT false,
    "consentMode" BOOLEAN NOT NULL DEFAULT false,
    "enhancedConversion" BOOLEAN NOT NULL DEFAULT false,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monitor_tag_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_health_history" (
    "id" TEXT NOT NULL,
    "monitorSiteId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "breakdown" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monitor_health_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitor_telegram_configs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monitor_telegram_configs_pkey" PRIMARY KEY ("id")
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
CREATE INDEX "notifications_organizationId_userId_read_idx" ON "notifications"("organizationId", "userId", "read");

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
CREATE INDEX "visitors_organizationId_personId_idx" ON "visitors"("organizationId", "personId");

-- CreateIndex
CREATE INDEX "visitors_organizationId_gclid_idx" ON "visitors"("organizationId", "gclid");

-- CreateIndex
CREATE INDEX "visitors_organizationId_gaClientId_idx" ON "visitors"("organizationId", "gaClientId");

-- CreateIndex
CREATE INDEX "visitors_organizationId_deviceFingerprint_idx" ON "visitors"("organizationId", "deviceFingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "visitors_organizationId_anonymousId_key" ON "visitors"("organizationId", "anonymousId");

-- CreateIndex
CREATE INDEX "sessions_organizationId_startedAt_idx" ON "sessions"("organizationId", "startedAt");

-- CreateIndex
CREATE INDEX "sessions_visitorId_startedAt_idx" ON "sessions"("visitorId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_organizationId_externalSessionId_key" ON "sessions"("organizationId", "externalSessionId");

-- CreateIndex
CREATE INDEX "consents_organizationId_personId_consentTime_idx" ON "consents"("organizationId", "personId", "consentTime");

-- CreateIndex
CREATE INDEX "consents_organizationId_visitorId_consentTime_idx" ON "consents"("organizationId", "visitorId", "consentTime");

-- CreateIndex
CREATE INDEX "attribution_snapshots_organizationId_entityType_entityId_idx" ON "attribution_snapshots"("organizationId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "attribution_snapshots_personId_createdAt_idx" ON "attribution_snapshots"("personId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "attribution_snapshots_organizationId_idempotencyKey_key" ON "attribution_snapshots"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "current_attributions_organizationId_replayBatchId_idx" ON "current_attributions"("organizationId", "replayBatchId");

-- CreateIndex
CREATE INDEX "current_attributions_personId_idx" ON "current_attributions"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "current_attributions_organizationId_entityType_entityId_mod_key" ON "current_attributions"("organizationId", "entityType", "entityId", "model");

-- CreateIndex
CREATE INDEX "data_quality_remediations_organizationId_status_idx" ON "data_quality_remediations"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "data_quality_remediations_organizationId_checkId_entityId_key" ON "data_quality_remediations"("organizationId", "checkId", "entityId");

-- CreateIndex
CREATE INDEX "attribution_replay_runs_organizationId_startedAt_idx" ON "attribution_replay_runs"("organizationId", "startedAt");

-- CreateIndex
CREATE INDEX "domain_events_organizationId_aggregateType_aggregateId_occu_idx" ON "domain_events"("organizationId", "aggregateType", "aggregateId", "occurredAt");

-- CreateIndex
CREATE INDEX "domain_events_organizationId_eventType_occurredAt_idx" ON "domain_events"("organizationId", "eventType", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "domain_events_organizationId_idempotencyKey_key" ON "domain_events"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "outbox_events_processedAt_availableAt_idx" ON "outbox_events"("processedAt", "availableAt");

-- CreateIndex
CREATE INDEX "outbox_events_organizationId_topic_idx" ON "outbox_events"("organizationId", "topic");

-- CreateIndex
CREATE INDEX "feature_vectors_organizationId_calculatedAt_idx" ON "feature_vectors"("organizationId", "calculatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "feature_vectors_organizationId_personId_key" ON "feature_vectors"("organizationId", "personId");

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
CREATE INDEX "marketing_events_organizationId_gaClientId_idx" ON "marketing_events"("organizationId", "gaClientId");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_sessionId_idx" ON "marketing_events"("organizationId", "sessionId");

-- CreateIndex
CREATE INDEX "marketing_events_organizationId_visitorId_idx" ON "marketing_events"("organizationId", "visitorId");

-- CreateIndex
CREATE UNIQUE INDEX "marketing_events_organizationId_dedupeKey_key" ON "marketing_events"("organizationId", "dedupeKey");

-- CreateIndex
CREATE INDEX "touchpoints_personId_occurredAt_idx" ON "touchpoints"("personId", "occurredAt");

-- CreateIndex
CREATE INDEX "touchpoints_organizationId_occurredAt_idx" ON "touchpoints"("organizationId", "occurredAt");

-- CreateIndex
CREATE INDEX "touchpoints_organizationId_idx" ON "touchpoints"("organizationId");

-- CreateIndex
CREATE INDEX "touchpoints_marketingEventId_idx" ON "touchpoints"("marketingEventId");

-- CreateIndex
CREATE INDEX "touchpoints_quoteId_idx" ON "touchpoints"("quoteId");

-- CreateIndex
CREATE INDEX "touchpoints_paymentId_idx" ON "touchpoints"("paymentId");

-- CreateIndex
CREATE INDEX "touchpoints_visitorId_idx" ON "touchpoints"("visitorId");

-- CreateIndex
CREATE INDEX "touchpoints_sessionId_idx" ON "touchpoints"("sessionId");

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
CREATE INDEX "timeline_entries_marketingEventId_idx" ON "timeline_entries"("marketingEventId");

-- CreateIndex
CREATE INDEX "timeline_entries_quoteId_idx" ON "timeline_entries"("quoteId");

-- CreateIndex
CREATE INDEX "timeline_entries_paymentId_idx" ON "timeline_entries"("paymentId");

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
CREATE INDEX "offline_conversions_organizationId_status_createdAt_idx" ON "offline_conversions"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "offline_conversions_organizationId_status_nextRetryAt_idx" ON "offline_conversions"("organizationId", "status", "nextRetryAt");

-- CreateIndex
CREATE INDEX "offline_conversions_personId_idx" ON "offline_conversions"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "offline_conversions_organizationId_idempotencyKey_key" ON "offline_conversions"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "offline_conversion_deliveries_organizationId_conversionId_c_idx" ON "offline_conversion_deliveries"("organizationId", "conversionId", "createdAt");

-- CreateIndex
CREATE INDEX "offline_conversion_deliveries_organizationId_status_created_idx" ON "offline_conversion_deliveries"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "call_logs_organizationId_occurredAt_idx" ON "call_logs"("organizationId", "occurredAt");

-- CreateIndex
CREATE INDEX "call_logs_personId_idx" ON "call_logs"("personId");

-- CreateIndex
CREATE INDEX "call_logs_organizationId_phone_idx" ON "call_logs"("organizationId", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "call_logs_organizationId_externalCallId_key" ON "call_logs"("organizationId", "externalCallId");

-- CreateIndex
CREATE INDEX "email_messages_organizationId_receivedAt_idx" ON "email_messages"("organizationId", "receivedAt");

-- CreateIndex
CREATE INDEX "email_messages_organizationId_parseStatus_idx" ON "email_messages"("organizationId", "parseStatus");

-- CreateIndex
CREATE INDEX "email_messages_personId_idx" ON "email_messages"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "email_messages_organizationId_messageId_key" ON "email_messages"("organizationId", "messageId");

-- CreateIndex
CREATE INDEX "match_decisions_organizationId_createdAt_idx" ON "match_decisions"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "match_decisions_organizationId_personId_idx" ON "match_decisions"("organizationId", "personId");

-- CreateIndex
CREATE INDEX "match_decisions_organizationId_outcome_idx" ON "match_decisions"("organizationId", "outcome");

-- CreateIndex
CREATE INDEX "match_decisions_organizationId_entityType_entityId_idx" ON "match_decisions"("organizationId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "whatsapp_conversations_organizationId_phone_idx" ON "whatsapp_conversations"("organizationId", "phone");

-- CreateIndex
CREATE INDEX "whatsapp_conversations_organizationId_personId_idx" ON "whatsapp_conversations"("organizationId", "personId");

-- CreateIndex
CREATE INDEX "whatsapp_conversations_personId_idx" ON "whatsapp_conversations"("personId");

-- CreateIndex
CREATE INDEX "whatsapp_conversations_organizationId_chatId_idx" ON "whatsapp_conversations"("organizationId", "chatId");

-- CreateIndex
CREATE INDEX "whatsapp_conversations_organizationId_lastMessageAt_idx" ON "whatsapp_conversations"("organizationId", "lastMessageAt");

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_conversations_organizationId_conversationId_key" ON "whatsapp_conversations"("organizationId", "conversationId");

-- CreateIndex
CREATE INDEX "monitor_sites_organizationId_idx" ON "monitor_sites"("organizationId");

-- CreateIndex
CREATE INDEX "monitor_sites_connectedAccountId_idx" ON "monitor_sites"("connectedAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "monitor_sites_organizationId_url_key" ON "monitor_sites"("organizationId", "url");

-- CreateIndex
CREATE INDEX "monitor_landing_pages_monitorSiteId_idx" ON "monitor_landing_pages"("monitorSiteId");

-- CreateIndex
CREATE UNIQUE INDEX "monitor_landing_pages_monitorSiteId_url_key" ON "monitor_landing_pages"("monitorSiteId", "url");

-- CreateIndex
CREATE INDEX "monitor_health_checks_monitorSiteId_createdAt_idx" ON "monitor_health_checks"("monitorSiteId", "createdAt");

-- CreateIndex
CREATE INDEX "monitor_health_checks_landingPageId_idx" ON "monitor_health_checks"("landingPageId");

-- CreateIndex
CREATE INDEX "monitor_alerts_monitorSiteId_isActive_idx" ON "monitor_alerts"("monitorSiteId", "isActive");

-- CreateIndex
CREATE INDEX "monitor_alerts_monitorSiteId_issueCode_isActive_idx" ON "monitor_alerts"("monitorSiteId", "issueCode", "isActive");

-- CreateIndex
CREATE INDEX "monitor_alerts_monitorSiteId_issueCode_landingPageUrl_isAct_idx" ON "monitor_alerts"("monitorSiteId", "issueCode", "landingPageUrl", "isActive");

-- CreateIndex
CREATE INDEX "monitor_scan_reports_monitorSiteId_createdAt_idx" ON "monitor_scan_reports"("monitorSiteId", "createdAt");

-- CreateIndex
CREATE INDEX "monitor_screenshots_healthCheckId_idx" ON "monitor_screenshots"("healthCheckId");

-- CreateIndex
CREATE INDEX "monitor_tag_snapshots_monitorSiteId_createdAt_idx" ON "monitor_tag_snapshots"("monitorSiteId", "createdAt");

-- CreateIndex
CREATE INDEX "monitor_tag_snapshots_landingPageId_idx" ON "monitor_tag_snapshots"("landingPageId");

-- CreateIndex
CREATE INDEX "monitor_health_history_monitorSiteId_createdAt_idx" ON "monitor_health_history"("monitorSiteId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "monitor_telegram_configs_organizationId_key" ON "monitor_telegram_configs"("organizationId");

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
ALTER TABLE "sync_logs" ADD CONSTRAINT "sync_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_checkpoints" ADD CONSTRAINT "sync_checkpoints_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_ads_campaigns" ADD CONSTRAINT "google_ads_campaigns_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_ads_keywords" ADD CONSTRAINT "google_ads_keywords_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ga4_daily_metrics" ADD CONSTRAINT "ga4_daily_metrics_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ga4_traffic_sources" ADD CONSTRAINT "ga4_traffic_sources_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_console_queries" ADD CONSTRAINT "search_console_queries_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meta_campaign_insights" ADD CONSTRAINT "meta_campaign_insights_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clarity_daily_metrics" ADD CONSTRAINT "clarity_daily_metrics_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metrica_daily_metrics" ADD CONSTRAINT "metrica_daily_metrics_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_events" ADD CONSTRAINT "alert_events_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "alert_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_insights" ADD CONSTRAINT "ai_insights_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_insights" ADD CONSTRAINT "ai_insights_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ga4_landing_page_metrics" ADD CONSTRAINT "ga4_landing_page_metrics_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ga4_utm_metrics" ADD CONSTRAINT "ga4_utm_metrics_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_ads_device_metrics" ADD CONSTRAINT "google_ads_device_metrics_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_ads_country_metrics" ADD CONSTRAINT "google_ads_country_metrics_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "google_ads_hourly_metrics" ADD CONSTRAINT "google_ads_hourly_metrics_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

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
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attribution_snapshots" ADD CONSTRAINT "attribution_snapshots_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attribution_snapshots" ADD CONSTRAINT "attribution_snapshots_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attribution_snapshots" ADD CONSTRAINT "attribution_snapshots_timelineEntryId_fkey" FOREIGN KEY ("timelineEntryId") REFERENCES "timeline_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "current_attributions" ADD CONSTRAINT "current_attributions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_quality_remediations" ADD CONSTRAINT "data_quality_remediations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attribution_replay_runs" ADD CONSTRAINT "attribution_replay_runs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "domain_events" ADD CONSTRAINT "domain_events_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_domainEventId_fkey" FOREIGN KEY ("domainEventId") REFERENCES "domain_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feature_vectors" ADD CONSTRAINT "feature_vectors_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feature_vectors" ADD CONSTRAINT "feature_vectors_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_links" ADD CONSTRAINT "identity_links_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_links" ADD CONSTRAINT "identity_links_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_events" ADD CONSTRAINT "marketing_events_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_events" ADD CONSTRAINT "marketing_events_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_marketingEventId_fkey" FOREIGN KEY ("marketingEventId") REFERENCES "marketing_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "visitors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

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
ALTER TABLE "offline_conversions" ADD CONSTRAINT "offline_conversions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offline_conversions" ADD CONSTRAINT "offline_conversions_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offline_conversions" ADD CONSTRAINT "offline_conversions_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offline_conversions" ADD CONSTRAINT "offline_conversions_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offline_conversion_deliveries" ADD CONSTRAINT "offline_conversion_deliveries_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offline_conversion_deliveries" ADD CONSTRAINT "offline_conversion_deliveries_conversionId_fkey" FOREIGN KEY ("conversionId") REFERENCES "offline_conversions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_logs" ADD CONSTRAINT "call_logs_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_messages" ADD CONSTRAINT "email_messages_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_decisions" ADD CONSTRAINT "match_decisions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_decisions" ADD CONSTRAINT "match_decisions_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_matchDecisionId_fkey" FOREIGN KEY ("matchDecisionId") REFERENCES "match_decisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_sites" ADD CONSTRAINT "monitor_sites_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_sites" ADD CONSTRAINT "monitor_sites_connectedAccountId_fkey" FOREIGN KEY ("connectedAccountId") REFERENCES "connected_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_landing_pages" ADD CONSTRAINT "monitor_landing_pages_monitorSiteId_fkey" FOREIGN KEY ("monitorSiteId") REFERENCES "monitor_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_health_checks" ADD CONSTRAINT "monitor_health_checks_monitorSiteId_fkey" FOREIGN KEY ("monitorSiteId") REFERENCES "monitor_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_health_checks" ADD CONSTRAINT "monitor_health_checks_landingPageId_fkey" FOREIGN KEY ("landingPageId") REFERENCES "monitor_landing_pages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_alerts" ADD CONSTRAINT "monitor_alerts_monitorSiteId_fkey" FOREIGN KEY ("monitorSiteId") REFERENCES "monitor_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_scan_reports" ADD CONSTRAINT "monitor_scan_reports_monitorSiteId_fkey" FOREIGN KEY ("monitorSiteId") REFERENCES "monitor_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_screenshots" ADD CONSTRAINT "monitor_screenshots_healthCheckId_fkey" FOREIGN KEY ("healthCheckId") REFERENCES "monitor_health_checks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_tag_snapshots" ADD CONSTRAINT "monitor_tag_snapshots_monitorSiteId_fkey" FOREIGN KEY ("monitorSiteId") REFERENCES "monitor_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_tag_snapshots" ADD CONSTRAINT "monitor_tag_snapshots_landingPageId_fkey" FOREIGN KEY ("landingPageId") REFERENCES "monitor_landing_pages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_health_history" ADD CONSTRAINT "monitor_health_history_monitorSiteId_fkey" FOREIGN KEY ("monitorSiteId") REFERENCES "monitor_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitor_telegram_configs" ADD CONSTRAINT "monitor_telegram_configs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
