import type { MonitorChecker } from './types';
import { httpCheckers } from './categories/http.checker';
import { robotsCheckers } from './categories/robots.checker';
import { sitemapCheckers } from './categories/sitemap.checker';
import { headingCheckers, htmlCheckers } from './categories/html.checker';
import { googleTagsCheckers, marketingTagsCheckers } from './categories/google-tags.checker';
import {
  ctaCheckers,
  emailCheckers,
  formCheckers,
  phoneCheckers,
  socialCheckers,
  whatsappCheckers,
} from './categories/conversion.checker';
import { performanceCheckers, securityCheckersAll } from './categories/performance-security.checker';
import {
  googleAdsCheckers,
  imageCheckers,
  landingHealthCheckers,
  mobileCheckers,
  seoCheckers,
} from './categories/seo-landing.checker';

export const ALL_MONITOR_CHECKERS: MonitorChecker[] = [
  ...httpCheckers,
  ...robotsCheckers,
  ...sitemapCheckers,
  ...htmlCheckers,
  ...headingCheckers,
  ...googleTagsCheckers,
  ...marketingTagsCheckers,
  ...formCheckers,
  ...ctaCheckers,
  ...phoneCheckers,
  ...whatsappCheckers,
  ...emailCheckers,
  ...socialCheckers,
  ...performanceCheckers,
  ...securityCheckersAll,
  ...seoCheckers,
  ...imageCheckers,
  ...mobileCheckers,
  ...landingHealthCheckers,
  ...googleAdsCheckers,
];

export function getCheckerById(id: string): MonitorChecker | undefined {
  return ALL_MONITOR_CHECKERS.find((c) => c.id === id);
}

export function getCheckersByCategory(category: string): MonitorChecker[] {
  return ALL_MONITOR_CHECKERS.filter((c) => c.category === category);
}
