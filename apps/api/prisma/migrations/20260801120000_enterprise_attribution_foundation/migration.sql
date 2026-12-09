-- Enterprise attribution foundation. This migration is intentionally additive:
-- existing API paths continue to use persons, marketing_events, touchpoints and timeline_entries.

ALTER TYPE "MarketingEventType" ADD VALUE IF NOT EXISTS 'SALE_COMPLETED';
ALTER TYPE "MarketingEventType" ADD VALUE IF NOT EXISTS 'INVOICE_CREATED';
ALTER TYPE "MarketingEventType" ADD VALUE IF NOT EXISTS 'OFFLINE_CONVERSION_UPLOADED';
ALTER TYPE "IdentityType" ADD VALUE IF NOT EXISTS 'GBRAID';
ALTER TYPE "IdentityType" ADD VALUE IF NOT EXISTS 'WBRAID';
ALTER TYPE "IdentityType" ADD VALUE IF NOT EXISTS 'MSCLKID';
ALTER TYPE "IdentityType" ADD VALUE IF NOT EXISTS 'TTCLID';
ALTER TYPE "IdentityType" ADD VALUE IF NOT EXISTS 'GA_CLIENT_ID';
ALTER TYPE "IdentityType" ADD VALUE IF NOT EXISTS 'VISITOR_ID';
ALTER TYPE "TimelineEntryKind" ADD VALUE IF NOT EXISTS 'SESSION';
ALTER TYPE "TimelineEntryKind" ADD VALUE IF NOT EXISTS 'LEAD';
ALTER TYPE "TimelineEntryKind" ADD VALUE IF NOT EXISTS 'SALE';
ALTER TYPE "TimelineEntryKind" ADD VALUE IF NOT EXISTS 'INVOICE';
ALTER TYPE "TimelineEntryKind" ADD VALUE IF NOT EXISTS 'OFFLINE_CONVERSION';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ENTITY_CREATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ENTITY_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ENTITY_DELETE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'IDENTITY_MERGE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'OFFLINE_CONVERSION_UPLOAD';

CREATE TYPE "AttributionModel" AS ENUM ('FIRST_TOUCH', 'LAST_TOUCH', 'LINEAR', 'POSITION_BASED', 'TIME_DECAY');
CREATE TYPE "AttributionSnapshotEntity" AS ENUM ('LEAD', 'QUOTE', 'SALE', 'INVOICE', 'PAYMENT');
CREATE TYPE "OfflineConversionStatus" AS ENUM ('PENDING', 'PROCESSING', 'UPLOADED', 'RETRYING', 'FAILED', 'BLOCKED_BY_CONSENT');

ALTER TABLE "marketing_events"
  ADD COLUMN "gbraid" TEXT,
  ADD COLUMN "wbraid" TEXT,
  ADD COLUMN "msclkid" TEXT,
  ADD COLUMN "ttclid" TEXT,
  ADD COLUMN "gaClientId" TEXT;
ALTER TABLE "touchpoints"
  ADD COLUMN "visitorId" TEXT,
  ADD COLUMN "sessionId" TEXT;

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

CREATE TABLE "sessions" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "visitorId" TEXT NOT NULL,
  "externalSessionId" TEXT,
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

CREATE TABLE "attribution_snapshots" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "entityType" "AttributionSnapshotEntity" NOT NULL,
  "entityId" TEXT NOT NULL,
  "model" "AttributionModel" NOT NULL,
  "confidence" INTEGER NOT NULL,
  "firstTouch" JSONB NOT NULL,
  "lastTouch" JSONB NOT NULL,
  "credits" JSONB NOT NULL,
  "source" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "timelineEntryId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "attribution_snapshots_pkey" PRIMARY KEY ("id")
);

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
  "uploadedAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "offline_conversions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "visitors_organizationId_anonymousId_key" ON "visitors"("organizationId", "anonymousId");
CREATE UNIQUE INDEX "sessions_organizationId_externalSessionId_key" ON "sessions"("organizationId", "externalSessionId");
CREATE UNIQUE INDEX "attribution_snapshots_organizationId_idempotencyKey_key" ON "attribution_snapshots"("organizationId", "idempotencyKey");
CREATE UNIQUE INDEX "domain_events_organizationId_idempotencyKey_key" ON "domain_events"("organizationId", "idempotencyKey");
CREATE UNIQUE INDEX "feature_vectors_organizationId_personId_key" ON "feature_vectors"("organizationId", "personId");
CREATE UNIQUE INDEX "offline_conversions_organizationId_idempotencyKey_key" ON "offline_conversions"("organizationId", "idempotencyKey");
CREATE INDEX "outbox_events_processedAt_availableAt_idx" ON "outbox_events"("processedAt", "availableAt");
CREATE INDEX "offline_conversions_organizationId_status_createdAt_idx" ON "offline_conversions"("organizationId", "status", "createdAt");

ALTER TABLE "visitors" ADD CONSTRAINT "visitors_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "visitors"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "consents" ADD CONSTRAINT "consents_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "consents" ADD CONSTRAINT "consents_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "attribution_snapshots" ADD CONSTRAINT "attribution_snapshots_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attribution_snapshots" ADD CONSTRAINT "attribution_snapshots_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "domain_events" ADD CONSTRAINT "domain_events_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_domainEventId_fkey" FOREIGN KEY ("domainEventId") REFERENCES "domain_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "feature_vectors" ADD CONSTRAINT "feature_vectors_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "feature_vectors" ADD CONSTRAINT "feature_vectors_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "offline_conversions" ADD CONSTRAINT "offline_conversions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "offline_conversions" ADD CONSTRAINT "offline_conversions_personId_fkey" FOREIGN KEY ("personId") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "offline_conversions" ADD CONSTRAINT "offline_conversions_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "offline_conversions" ADD CONSTRAINT "offline_conversions_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "visitors"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "touchpoints" ADD CONSTRAINT "touchpoints_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
