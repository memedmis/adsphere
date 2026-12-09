#!/usr/bin/env node
/**
 * Migration Validation — run after every `db:prod:migrate:deploy`.
 *
 * Checks (per adsphere-migrations.mdc "Verification" stage):
 *   1. Table existence      — every enterprise-attribution table is reachable.
 *   2. FK integrity          — no orphan rows across the new relations.
 *   3. NULL integrity        — required business fields aren't unexpectedly null.
 *   4. Index presence        — expected indexes exist (Postgres only; informational on SQLite).
 *
 * Exits non-zero (and prints a JSON report) if any FK/NULL check fails, so it
 * is safe to wire into a CI/CD deploy gate.
 *
 * Usage: node scripts/verify-migration.mjs [--json]
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const asJson = process.argv.includes('--json');

const report = {
  startedAt: new Date().toISOString(),
  provider: (process.env.DATABASE_URL || '').startsWith('postgresql') ? 'postgresql' : 'sqlite',
  tableExistence: [],
  fkIntegrity: [],
  nullIntegrity: [],
  indexPresence: [],
  ok: true,
};

async function checkTable(name, fn) {
  try {
    await fn();
    report.tableExistence.push({ table: name, status: 'ok' });
  } catch (error) {
    report.tableExistence.push({ table: name, status: 'error', message: error.message });
    report.ok = false;
  }
}

async function checkFk(label, childTable, childColumn, parentTable, parentColumn = 'id') {
  try {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*) as cnt FROM "${childTable}" c LEFT JOIN "${parentTable}" p ON c."${childColumn}" = p."${parentColumn}" WHERE c."${childColumn}" IS NOT NULL AND p."${parentColumn}" IS NULL`,
    );
    const orphanCount = Number(rows[0]?.cnt ?? 0);
    const status = orphanCount === 0 ? 'ok' : 'fail';
    if (status === 'fail') report.ok = false;
    report.fkIntegrity.push({ check: label, orphanCount, status });
  } catch (error) {
    report.fkIntegrity.push({ check: label, status: 'error', message: error.message });
    report.ok = false;
  }
}

async function checkNullRaw(label, table, column, severity = 'fail', emptyStringToo = false) {
  try {
    const emptyClause = emptyStringToo ? ` OR "${column}" = ''` : '';
    const rows = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*) as cnt FROM "${table}" WHERE "${column}" IS NULL${emptyClause}`,
    );
    const nullCount = Number(rows[0]?.cnt ?? 0);
    const status = nullCount === 0 ? 'ok' : severity;
    if (status === 'fail') report.ok = false;
    report.nullIntegrity.push({ check: label, nullCount, status });
  } catch (error) {
    report.nullIntegrity.push({ check: label, status: 'error', message: error.message });
    report.ok = false;
  }
}

async function main() {
  await checkTable('visitors', () => prisma.visitor.count());
  await checkTable('sessions', () => prisma.session.count());
  await checkTable('consents', () => prisma.consent.count());
  await checkTable('domain_events', () => prisma.domainEvent.count());
  await checkTable('outbox_events', () => prisma.outboxEvent.count());
  await checkTable('attribution_snapshots', () => prisma.attributionSnapshot.count());
  await checkTable('current_attributions', () => prisma.currentAttribution.count());
  await checkTable('attribution_replay_runs', () => prisma.attributionReplayRun.count());
  await checkTable('offline_conversions', () => prisma.offlineConversion.count());
  await checkTable('offline_conversion_deliveries', () => prisma.offlineConversionDelivery.count());
  await checkTable('data_quality_remediations', () => prisma.dataQualityRemediation.count());
  await checkTable('feature_vectors', () => prisma.featureVector.count());

  await checkFk('attribution_snapshots.personId -> persons', 'attribution_snapshots', 'personId', 'persons');
  await checkFk('attribution_snapshots.organizationId -> organizations', 'attribution_snapshots', 'organizationId', 'organizations');
  await checkFk('offline_conversion_deliveries.conversionId -> offline_conversions', 'offline_conversion_deliveries', 'conversionId', 'offline_conversions');
  await checkFk('current_attributions.organizationId -> organizations', 'current_attributions', 'organizationId', 'organizations');
  await checkFk('sessions.visitorId -> visitors', 'sessions', 'visitorId', 'visitors');

  await checkNullRaw('attribution_snapshots.confidence not null', 'attribution_snapshots', 'confidence');
  await checkNullRaw('attribution_snapshots.idempotencyKey not null/empty', 'attribution_snapshots', 'idempotencyKey', 'fail', true);
  // Informational only — confidenceBreakdown is additive/nullable so pre-existing rows
  // created before this migration are expected to be null; never fails the gate.
  await checkNullRaw(
    'attribution_snapshots.confidenceBreakdown backfill coverage (informational)',
    'attribution_snapshots',
    'confidenceBreakdown',
    'warn',
  );

  if (report.provider === 'postgresql') {
    try {
      const rows = await prisma.$queryRawUnsafe(
        `SELECT tablename, indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename IN
         ('attribution_snapshots','offline_conversions','offline_conversion_deliveries','current_attributions')`,
      );
      report.indexPresence = rows;
    } catch (error) {
      report.indexPresence = [{ status: 'error', message: error.message }];
    }

    try {
      const triggers = await prisma.$queryRawUnsafe(
        `SELECT event_object_table, trigger_name FROM information_schema.triggers
         WHERE event_object_table IN ('attribution_snapshots','offline_conversion_deliveries','audit_logs')`,
      );
      report.appendOnlyTriggers = triggers;
      if (triggers.length < 6) {
        report.ok = false;
        report.triggerWarning = 'Expected 6 append-only triggers (2 per table); found fewer — run the append_only_triggers migration.';
      }
    } catch (error) {
      report.appendOnlyTriggers = [{ status: 'error', message: error.message }];
    }
  } else {
    report.indexPresence = [{ note: 'SQLite dev DB — index/trigger introspection skipped, verified at migrate-deploy time on Postgres.' }];
  }

  report.finishedAt = new Date().toISOString();

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\nMigration Verification Report (${report.provider})`);
    console.log('='.repeat(60));
    for (const t of report.tableExistence) console.log(`[table]   ${t.table.padEnd(32)} ${t.status}`);
    for (const f of report.fkIntegrity) console.log(`[fk]      ${f.check.padEnd(48)} ${f.status}${f.orphanCount ? ` (${f.orphanCount} orphans)` : ''}`);
    for (const n of report.nullIntegrity) console.log(`[null]    ${n.check.padEnd(48)} ${n.status}${n.nullCount ? ` (${n.nullCount})` : ''}`);
    console.log('='.repeat(60));
    console.log(report.ok ? 'RESULT: PASS' : 'RESULT: FAIL');
  }

  await prisma.$disconnect();
  process.exit(report.ok ? 0 : 1);
}

main().catch(async (error) => {
  console.error('Verification script crashed:', error);
  await prisma.$disconnect();
  process.exit(1);
});
