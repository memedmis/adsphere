#!/usr/bin/env node
/**
 * Dev maintenance CLI — timeline/attribution backfill, quote sync, data quality, org sync.
 *
 * Usage:
 *   node scripts/run-dev-ops.mjs [--task=all|backfill|quotes|quality|org-sync]
 *
 * Requires API running at API_URL (default http://localhost:4000/api/v1).
 * Reads apps/api/.env for QUOTE_SYNC_ORGANIZATION_ID when set.
 */

import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = join(__dirname, '..', '.env');

function loadEnvFile() {
  try {
    const content = readFileSync(envPath, 'utf8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // optional
  }
}

loadEnvFile();

const API_URL = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');
const API_BASE = API_URL.endsWith('/api/v1') ? API_URL : `${API_URL}/api/v1`;
const EMAIL = process.env.ADMIN_EMAIL || process.env.OPS_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD || process.env.OPS_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in apps/api/.env (the same values used by pnpm db:seed).');
  process.exit(1);
}
const taskArg = process.argv.find((a) => a.startsWith('--task='));
const TASK = taskArg ? taskArg.split('=')[1] : process.argv[2] || 'all';

async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let json;
  try {
    json = await res.json();
  } catch {
    json = { success: false, message: await res.text() };
  }

  if (!res.ok || json.success === false) {
    const message = json.message || json.error || JSON.stringify(json);
    throw new Error(`${method} ${path} failed (${res.status}): ${message}`);
  }

  return json.data ?? json;
}

async function waitForHealth(maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`API not reachable at ${API_BASE}/health — start with: pnpm dev`);
}

async function login() {
  const data = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: EMAIL, password: PASSWORD },
  });
  if (!data.accessToken) throw new Error('Login succeeded but no accessToken returned');
  return data.accessToken;
}

async function resolveOrgId(token) {
  const fromEnv = process.env.QUOTE_SYNC_ORGANIZATION_ID || process.env.EMAIL_INBOX_ORGANIZATION_ID;
  if (fromEnv) return fromEnv;

  const orgs = await apiFetch('/organizations', { token });
  if (!Array.isArray(orgs) || orgs.length === 0) {
    throw new Error('No organization found — run: pnpm db:seed');
  }
  return orgs[0].id;
}

function logStep(label, result) {
  console.log(`\n✓ ${label}`);
  console.log(JSON.stringify(result, null, 2));
}

async function runBackfill(token, orgId) {
  logStep('Timeline backfill', await apiFetch(`/timeline/backfill/${orgId}`, { method: 'POST', token }));
  logStep(
    'Attribution backfill',
    await apiFetch(`/identity/backfill-attribution/${orgId}`, { method: 'POST', token }),
  );
}

async function runQuotes(token, orgId) {
  logStep('Quote sync', await apiFetch(`/quotes/sync/${orgId}`, { method: 'POST', token }));
}

async function runQuality(token, orgId) {
  logStep('Data quality', await apiFetch(`/data-quality/${orgId}/run`, { method: 'POST', token }));
}

async function runOrgSync(token, orgId) {
  logStep('Organization sync (quotes/payments/email)', await apiFetch(`/sync/organization/${orgId}`, { method: 'POST', token }));
}

async function main() {
  console.log(`AdSphere dev ops — task: ${TASK}`);
  console.log(`API: ${API_BASE}`);

  await waitForHealth();
  const token = await login();
  const orgId = await resolveOrgId(token);
  console.log(`Organization: ${orgId}`);

  const tasks = {
    backfill: () => runBackfill(token, orgId),
    quotes: () => runQuotes(token, orgId),
    quality: () => runQuality(token, orgId),
    'org-sync': () => runOrgSync(token, orgId),
    all: async () => {
      await runBackfill(token, orgId);
      await runQuotes(token, orgId);
      await runQuality(token, orgId);
      await runOrgSync(token, orgId);
    },
  };

  const runner = tasks[TASK];
  if (!runner) {
    console.error(`Unknown task "${TASK}". Use: all | backfill | quotes | quality | org-sync`);
    process.exit(1);
  }

  await runner();
  console.log('\nDone.');
}

main().catch((err) => {
  console.error('\nOps failed:', err.message);
  process.exit(1);
});
