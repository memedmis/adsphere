export const MONITOR_QUEUE = 'monitor-checks';

export const MONITOR_JOB = {
  RUN_ALL_ORGS: 'run-all-orgs',
  RUN_SITE: 'run-site',
  RUN_LANDING_PAGE: 'run-landing-page',
  RUN_PLAYWRIGHT: 'run-playwright',
} as const;

export interface MonitorSiteJobData {
  monitorSiteId: string;
  organizationId: string;
}

export interface MonitorLandingPageJobData {
  monitorSiteId: string;
  landingPageId: string;
  organizationId: string;
}

export interface MonitorPlaywrightJobData {
  monitorSiteId: string;
  url: string;
  healthCheckId: string;
  landingPageId?: string;
}
