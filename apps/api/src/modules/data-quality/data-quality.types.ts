export type QualitySeverity = 'ok' | 'warning' | 'critical';

export interface QualityCheck {
  id: string;
  label: string;
  severity: QualitySeverity;
  message: string;
  value?: number | string;
  recommendation?: string;
}

export interface DataQualityReport {
  organizationId: string;
  score: number;
  checkedAt: string;
  checks: QualityCheck[];
  summary: { ok: number; warning: number; critical: number };
}

export interface DataQualitySummary {
  score: number;
  criticalCount: number;
  warningCount: number;
  topIssues: string[];
}
