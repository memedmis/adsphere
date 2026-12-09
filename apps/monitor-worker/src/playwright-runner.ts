import * as fs from 'fs';
import * as path from 'path';

export interface PlaywrightJobResult {
  issueCodes: string[];
  errors: string[];
  warnings: string[];
  conversionRequestSent: boolean;
  ga4EventSent: boolean;
  screenshotPath?: string;
}

function evidenceDir(): string {
  const dir = process.env.MONITOR_EVIDENCE_DIR ?? path.join(process.cwd(), '..', 'api', 'uploads', 'monitor-evidence');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export async function runPlaywrightCheck(url: string, healthCheckId: string): Promise<PlaywrightJobResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const issueCodes: string[] = [];
  let conversionRequestSent = false;
  let ga4EventSent = false;
  let screenshotPath: string | undefined;

  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newContext({ userAgent: 'AdSphere-Monitor-Worker/1.0' }).then((c) => c.newPage());

    page.on('pageerror', () => issueCodes.push('JS_ERROR'));
    page.on('request', (req) => {
      const u = req.url();
      if (/googleads\.g\.doubleclick\.net|gtag\/conversion/.test(u)) conversionRequestSent = true;
      if (/google-analytics\.com/.test(u)) ga4EventSent = true;
    });

    const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    if (!response || response.status() >= 400) {
      errors.push(`HTTP ${response?.status() ?? 0}`);
      issueCodes.push('PAGE_DOWN');
    }

    await page.waitForTimeout(2000);

    if (!conversionRequestSent) {
      warnings.push('Dönüşüm isteği tespit edilemedi.');
      issueCodes.push('CONVERSION_REQUEST_FAILED');
    }

    if (errors.length > 0 || warnings.length > 0) {
      screenshotPath = path.join(evidenceDir(), `${healthCheckId}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
    }

    await browser.close();
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Playwright hatası');
    issueCodes.push('PAGE_DOWN');
  }

  return {
    issueCodes: [...new Set(issueCodes)],
    errors,
    warnings,
    conversionRequestSent,
    ga4EventSent,
    screenshotPath,
  };
}
