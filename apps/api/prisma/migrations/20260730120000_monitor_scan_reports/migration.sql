-- Monitor scan reports and per-landing-page alerts
ALTER TABLE "monitor_alerts" ADD COLUMN IF NOT EXISTS "landing_page_url" TEXT;
ALTER TABLE "monitor_alerts" ADD COLUMN IF NOT EXISTS "scan_report_id" TEXT;
ALTER TABLE "monitor_alerts" ADD COLUMN IF NOT EXISTS "severity" TEXT NOT NULL DEFAULT 'WARNING';

CREATE TABLE IF NOT EXISTS "monitor_scan_reports" (
    "id" TEXT NOT NULL,
    "monitor_site_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "pages_checked" INTEGER NOT NULL,
    "issue_count" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "findings" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monitor_scan_reports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "monitor_scan_reports_monitor_site_id_created_at_idx"
ON "monitor_scan_reports"("monitor_site_id", "created_at");

ALTER TABLE "monitor_scan_reports"
ADD CONSTRAINT "monitor_scan_reports_monitor_site_id_fkey"
FOREIGN KEY ("monitor_site_id") REFERENCES "monitor_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "monitor_alerts_site_issue_url_active_idx"
ON "monitor_alerts"("monitor_site_id", "issue_code", "landing_page_url", "is_active");
