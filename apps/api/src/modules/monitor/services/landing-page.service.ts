import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { MonitorHealthLevel } from '@prisma/client';
import { filterUrlsForSite } from '../utils/monitor-url.utils';

@Injectable()
export class LandingPageService {
  constructor(private readonly prisma: PrismaService) {}

  async upsertLandingPages(monitorSiteId: string, urls: string[]) {
    const unique = [...new Set(urls.map((url) => this.normalizeUrl(url)).filter(Boolean))];
    for (const url of unique) {
      await this.prisma.monitorLandingPage.upsert({
        where: { monitorSiteId_url: { monitorSiteId, url } },
        create: { monitorSiteId, url },
        update: {},
      });
    }
    return this.prisma.monitorLandingPage.findMany({
      where: { monitorSiteId },
      orderBy: { url: 'asc' },
    });
  }

  async syncLandingPages(monitorSiteId: string, urls: string[]) {
    const site = await this.prisma.monitorSite.findUnique({
      where: { id: monitorSiteId },
      select: { url: true },
    });
    const hostScoped = site ? filterUrlsForSite(site.url, urls) : urls;
    const unique = [...new Set(hostScoped.map((url) => this.normalizeUrl(url)).filter(Boolean))];
    for (const url of unique) {
      await this.prisma.monitorLandingPage.upsert({
        where: { monitorSiteId_url: { monitorSiteId, url } },
        create: { monitorSiteId, url },
        update: {},
      });
    }
    if (unique.length > 0) {
      await this.prisma.monitorLandingPage.deleteMany({
        where: { monitorSiteId, url: { notIn: unique } },
      });
    }
    return this.prisma.monitorLandingPage.findMany({
      where: { monitorSiteId },
      orderBy: { url: 'asc' },
    });
  }

  async summarizeOrganizationLandings(organizationId: string) {
    const pages = await this.prisma.monitorLandingPage.findMany({
      where: { monitorSite: { organizationId } },
      include: { monitorSite: { select: { name: true } } },
      orderBy: [{ lastCheckedAt: 'desc' }, { url: 'asc' }],
    });

    const byUrl = new Map<
      string,
      {
        id: string;
        hostname: string;
        url: string;
        pathname: string;
        status: MonitorHealthLevel;
        lastCheckedAt: Date | null;
        monitorSiteName: string;
      }
    >();

    for (const page of pages) {
      let hostname = page.url;
      let pathname = '/';
      try {
        const parsed = new URL(page.url);
        hostname = parsed.hostname;
        pathname = parsed.pathname || '/';
      } catch {
        /* keep raw */
      }

      const key = page.url.replace(/\/+$/, '') || page.url;
      const existing = byUrl.get(key);
      const pageTime = page.lastCheckedAt?.getTime() ?? 0;
      const existingTime = existing?.lastCheckedAt?.getTime() ?? 0;

      if (!existing || pageTime >= existingTime) {
        byUrl.set(key, {
          id: page.id,
          hostname,
          url: page.url,
          pathname,
          status: page.status,
          lastCheckedAt: page.lastCheckedAt,
          monitorSiteName: page.monitorSite.name,
        });
      }
    }

    return [...byUrl.values()].sort((a, b) => {
      const adHost = (h: string) => /^(adv|ads|lp|landing)\./i.test(h);
      const aAd = adHost(a.hostname) ? 0 : 1;
      const bAd = adHost(b.hostname) ? 0 : 1;
      if (aAd !== bAd) return aAd - bAd;
      return a.url.localeCompare(b.url);
    });
  }

  private normalizeUrl(url: string): string {
    try {
      const parsed = new URL(url.trim());
      parsed.hash = '';
      if (parsed.pathname !== '/' && parsed.pathname.endsWith('/')) {
        parsed.pathname = parsed.pathname.replace(/\/+$/, '');
      }
      return parsed.toString();
    } catch {
      return '';
    }
  }

  async updateLandingPageStatus(landingPageId: string, status: MonitorHealthLevel) {
    return this.prisma.monitorLandingPage.update({
      where: { id: landingPageId },
      data: { status, lastCheckedAt: new Date() },
    });
  }
}
