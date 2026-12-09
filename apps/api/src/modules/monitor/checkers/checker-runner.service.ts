import { Injectable, Logger } from '@nestjs/common';
import { ALL_MONITOR_CHECKERS } from './registry';
import type { AuditSummary, CheckerContext, CheckerResult, PageContext } from './types';

@Injectable()
export class CheckerRunnerService {
  private readonly logger = new Logger(CheckerRunnerService.name);

  async runAll(ctx: Omit<CheckerContext, 'page'> & { page: PageContext }): Promise<{
    results: CheckerResult[];
    summary: AuditSummary;
  }> {
    const results: CheckerResult[] = [];

    for (const checker of ALL_MONITOR_CHECKERS) {
      try {
        const result = await checker.run(ctx as CheckerContext);
        results.push(result);
      } catch (err) {
        this.logger.warn(`Checker ${checker.id} failed: ${err instanceof Error ? err.message : err}`);
        results.push({
          id: checker.id,
          category: checker.category,
          title: checker.title,
          description: checker.description,
          severity: 'WARNING',
          status: 'warning',
          evidence: [{ label: 'Hata', value: err instanceof Error ? err.message : 'Bilinmeyen hata', kind: 'text' }],
          url: ctx.url,
          checkedAt: new Date().toISOString(),
        });
      }
    }

    const summary = this.summarize(results);
    return { results, summary };
  }

  summarize(results: CheckerResult[]): AuditSummary {
    const success = results.filter((r) => r.status === 'success').length;
    const warning = results.filter((r) => r.status === 'warning').length;
    const critical = results.filter((r) => r.status === 'critical').length;
    const skipped = results.filter((r) => r.status === 'skipped').length;
    const scored = results.filter((r) => r.status !== 'skipped');

    // Kritik maddeler skoru baskın düşürmeli (7 kritik + 27 uyarı ≈ 85 değil, ~45)
    const score =
      scored.length === 0
        ? 100
        : Math.max(
            0,
            Math.min(
              100,
              Math.round(100 - critical * 5 - warning * 1.2),
            ),
          );

    return {
      total: results.length,
      success,
      warning,
      critical,
      skipped,
      score,
    };
  }

  issueCodesFromResults(results: CheckerResult[]): string[] {
    return results
      .filter((r) => r.severity === 'CRITICAL' || r.severity === 'WARNING')
      .filter((r) => r.severity !== 'SKIPPED')
      .map((r) => r.id.replace(/\./g, '_').toUpperCase());
  }
}
