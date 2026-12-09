import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';

export interface PlaywrightResult {
  passed: boolean;
  conversionRequestSent: boolean;
  ga4EventSent: boolean;
  issueCodes: string[];
  errors: string[];
  warnings: string[];
  consoleErrors: string[];
  jsErrors: string[];
  screenshotPath?: string;
  cls?: number;
  details?: Record<string, unknown>;
}

@Injectable()
export class PlaywrightService {
  private readonly logger = new Logger(PlaywrightService.name);

  constructor(private readonly configService: ConfigService) {}

  private getEvidenceDir(): string {
    const dir = this.configService.get<string>('MONITOR_EVIDENCE_DIR') ?? path.join(process.cwd(), 'uploads', 'monitor-evidence');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  async runConversionTest(url: string, healthCheckId?: string): Promise<PlaywrightResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const issueCodes: string[] = [];
    const consoleErrors: string[] = [];
    const jsErrors: string[] = [];
    let conversionRequestSent = false;
    let ga4EventSent = false;
    let screenshotPath: string | undefined;
    let cls: number | undefined;

    try {
      const { chromium } = await import('playwright');
      const browser = await chromium.launch({ headless: true });
      const page = await browser.newContext({ userAgent: 'AdSphere-Monitor/1.0 Playwright' }).then((ctx) => ctx.newPage());

      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('pageerror', (err) => {
        jsErrors.push(err.message);
        if (!issueCodes.includes('JS_ERROR')) issueCodes.push('JS_ERROR');
      });
      page.on('request', (req) => {
        const u = req.url();
        if (/googleads\.g\.doubleclick\.net|google\.com\/pagead|gtag\/conversion/.test(u)) {
          conversionRequestSent = true;
        }
        if (/google-analytics\.com|analytics\.google\.com/.test(u)) {
          ga4EventSent = true;
        }
      });

      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      if (!response || response.status() >= 400) {
        errors.push(`Sayfa HTTP ${response?.status() ?? 0}`);
        issueCodes.push('PAGE_DOWN');
      }

      await this.acceptCookies(page);
      await this.tryFillForm(page);
      await page.waitForTimeout(2000);

      try {
        cls = await page.evaluate(async () => {
          let shift = 0;
          await new Promise<void>((resolve) => {
            try {
              new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                  const e = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
                  if (entry.entryType === 'layout-shift' && !e.hadRecentInput) {
                    shift += e.value ?? 0;
                  }
                }
              }).observe({ type: 'layout-shift', buffered: true });
            } catch {
              /* ignore */
            }
            setTimeout(resolve, 1500);
          });
          return shift;
        });
        if (cls && cls > 0.25) issueCodes.push('CWV_POOR');
      } catch {
        /* ignore vitals */
      }

      const hasWhatsapp = await page.locator('a[href*="wa.me"], a[href*="whatsapp"]').count();
      const hasPhone = await page.locator('a[href^="tel:"]').count();
      if (hasWhatsapp === 0) {
        warnings.push('WhatsApp linki bulunamadı.');
        issueCodes.push('WHATSAPP_MISSING');
      }
      if (hasPhone === 0) {
        warnings.push('Telefon linki bulunamadı.');
        issueCodes.push('PHONE_MISSING');
      }

      if (!conversionRequestSent) {
        warnings.push('Dönüşüm isteği tespit edilemedi.');
        issueCodes.push('CONVERSION_REQUEST_FAILED');
      }

      const needsScreenshot = errors.length > 0 || warnings.length > 0;
      if (needsScreenshot) {
        const dir = this.getEvidenceDir();
        const filename = `${healthCheckId ?? Date.now()}.png`;
        screenshotPath = path.join(dir, filename);
        await page.screenshot({ path: screenshotPath, fullPage: true });
      }

      await browser.close();
    } catch (err) {
      this.logger.warn(`Playwright check failed for ${url}: ${err instanceof Error ? err.message : err}`);
      errors.push(err instanceof Error ? err.message : 'Playwright testi başarısız.');
    }

    return {
      passed: errors.length === 0 && issueCodes.filter((c) => c !== 'WHATSAPP_MISSING' && c !== 'PHONE_MISSING').length === 0,
      conversionRequestSent,
      ga4EventSent,
      issueCodes: [...new Set(issueCodes)],
      errors,
      warnings,
      consoleErrors,
      jsErrors,
      screenshotPath,
      cls,
      details: { conversionRequestSent, ga4EventSent },
    };
  }

  private async acceptCookies(page: import('playwright').Page) {
    for (const sel of ['button:has-text("Kabul")', 'button:has-text("Accept")', '[class*="accept"]', '#cookie-accept']) {
      try {
        const btn = page.locator(sel).first();
        if (await btn.isVisible({ timeout: 800 })) {
          await btn.click();
          return;
        }
      } catch {
        /* continue */
      }
    }
  }

  private async tryFillForm(page: import('playwright').Page) {
    try {
      const email = page.locator('input[type="email"]').first();
      if (await email.isVisible({ timeout: 1500 })) {
        await email.fill('test@adsphere.local');
        const submit = page.locator('button[type="submit"]').first();
        if (await submit.isVisible({ timeout: 800 })) {
          await submit.click();
          await page.waitForTimeout(2000);
        }
      }
    } catch {
      /* no form */
    }
  }
}
