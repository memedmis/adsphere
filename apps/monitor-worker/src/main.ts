import { config } from 'dotenv';
import { resolve } from 'path';
import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import { PrismaClient } from '@prisma/client';
import { runPlaywrightCheck } from './playwright-runner';

config({ path: resolve(__dirname, '../../../.env') });
config({ path: resolve(__dirname, '../../api/.env') });

const MONITOR_QUEUE = 'monitor-checks';
const RUN_PLAYWRIGHT = 'run-playwright';

const prisma = new PrismaClient();

async function finalizeViaApi(healthCheckId: string) {
  const apiUrl = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
  const secret = process.env.MONITOR_WORKER_SECRET;
  if (!secret) return false;

  const response = await fetch(`${apiUrl.replace(/\/$/, '')}/monitor/worker/finalize-playwright`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-monitor-worker-key': secret,
    },
    body: JSON.stringify({ healthCheckId }),
  });

  if (!response.ok) {
    const text = await response.text();
    console.warn(`Finalize API failed (${response.status}): ${text}`);
    return false;
  }

  return true;
}

async function main() {
  const connection = new IORedis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    maxRetriesPerRequest: null,
  });

  console.log('📡 AdSphere Monitor Worker starting...');

  const worker = new Worker(
    MONITOR_QUEUE,
    async (job) => {
      if (job.name !== RUN_PLAYWRIGHT) return { skipped: true };

      const { monitorSiteId, url, healthCheckId, landingPageId } = job.data as {
        monitorSiteId: string;
        url: string;
        healthCheckId: string;
        landingPageId?: string;
      };

      console.log(`Playwright job: ${url} (${healthCheckId})`);

      const check = await prisma.monitorHealthCheck.findUniqueOrThrow({
        where: { id: healthCheckId },
      });

      const errors = Array.isArray(check.errors) ? (check.errors as string[]) : [];
      const warnings = Array.isArray(check.warnings) ? (check.warnings as string[]) : [];
      const checks = (check.checks as Record<string, unknown>) ?? {};
      const issueCodes: string[] = check.issueCode ? [check.issueCode] : [];

      const pw = await runPlaywrightCheck(url, healthCheckId);
      for (const code of pw.issueCodes) {
        if (!issueCodes.includes(code)) issueCodes.push(code);
      }
      errors.push(...pw.errors);
      warnings.push(...pw.warnings);

      const merged = [...new Set(issueCodes)];
      const status = errors.length > 0 ? 'ERROR' : merged.length > 0 ? 'WARNING' : 'SUCCESS';

      if (pw.screenshotPath) {
        await prisma.monitorScreenshot.create({
          data: { healthCheckId, path: `${healthCheckId}.png` },
        });
      }

      await prisma.monitorHealthCheck.update({
        where: { id: healthCheckId },
        data: {
          status,
          issueCode: merged[0] ?? null,
          errors,
          warnings,
          checks: {
            ...checks,
            playwright: true,
            conversionRequestSent: pw.conversionRequestSent,
            ga4EventSent: pw.ga4EventSent,
            adsConversionPresent: pw.conversionRequestSent || Boolean(checks.adsConversionPresent),
            enhancedConversion: Boolean(checks.enhancedConversion),
          },
        },
      });

      if (landingPageId) {
        await prisma.monitorLandingPage.update({
          where: { id: landingPageId },
          data: { lastCheckedAt: new Date() },
        });
      }

      const finalized = await finalizeViaApi(healthCheckId);
      if (!finalized) {
        console.warn('MONITOR_WORKER_SECRET/API_URL yok — site skoru API üzerinden güncellenmedi');
      }

      console.log(`Playwright done: ${status} (${merged.join(', ') || 'ok'})`);
      return { healthCheckId, status, issueCodes: merged, monitorSiteId };
    },
    { connection, concurrency: 1 },
  );

  worker.on('failed', (job, err) => {
    console.error(`Job ${job?.id} failed:`, err.message);
  });

  process.on('SIGINT', async () => {
    await worker.close();
    await prisma.$disconnect();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
