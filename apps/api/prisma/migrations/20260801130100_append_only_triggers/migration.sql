-- Enterprise hardening: database-level append-only enforcement.
--
-- Repository-level immutability (never calling .update()/.delete()) is not a
-- sufficient guarantee — a bug, a future developer, or a manual psql session
-- could still mutate historical records. These triggers make it impossible
-- at the database engine level, independent of application code.
--
-- Scope (exactly the tables the audit called out): attribution_snapshots,
-- offline_conversion_deliveries, audit_logs. Every other table (including the
-- new current_attributions / attribution_replay_runs / offline_conversions
-- projections) remains mutable by design — they are live work-items, not
-- historical records.

CREATE OR REPLACE FUNCTION reject_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only: % is not permitted (row id=%)',
    TG_TABLE_NAME, TG_OP, COALESCE(OLD.id, 'unknown')
    USING ERRCODE = 'raise_exception';
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- attribution_snapshots
DROP TRIGGER IF EXISTS trg_attribution_snapshots_no_update ON "attribution_snapshots";
CREATE TRIGGER trg_attribution_snapshots_no_update
  BEFORE UPDATE ON "attribution_snapshots"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

DROP TRIGGER IF EXISTS trg_attribution_snapshots_no_delete ON "attribution_snapshots";
CREATE TRIGGER trg_attribution_snapshots_no_delete
  BEFORE DELETE ON "attribution_snapshots"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

-- offline_conversion_deliveries (provider delivery ledger)
DROP TRIGGER IF EXISTS trg_offline_conversion_deliveries_no_update ON "offline_conversion_deliveries";
CREATE TRIGGER trg_offline_conversion_deliveries_no_update
  BEFORE UPDATE ON "offline_conversion_deliveries"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

DROP TRIGGER IF EXISTS trg_offline_conversion_deliveries_no_delete ON "offline_conversion_deliveries";
CREATE TRIGGER trg_offline_conversion_deliveries_no_delete
  BEFORE DELETE ON "offline_conversion_deliveries"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

-- audit_logs
DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON "audit_logs";
CREATE TRIGGER trg_audit_logs_no_update
  BEFORE UPDATE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();

DROP TRIGGER IF EXISTS trg_audit_logs_no_delete ON "audit_logs";
CREATE TRIGGER trg_audit_logs_no_delete
  BEFORE DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION reject_mutation();
