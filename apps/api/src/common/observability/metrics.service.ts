import { Injectable } from '@nestjs/common';

interface HistogramStats {
  count: number;
  sum: number;
  min: number;
  max: number;
}

/**
 * Minimal, dependency-free metrics registry (no Prometheus client / OTel SDK
 * install required). Exposed in Prometheus text exposition format at
 * `GET /api/v1/observability/metrics` so a standard Prometheus scrape config
 * or `curl` both work — swap for `@opentelemetry/sdk-node` + an OTLP exporter
 * later without changing any call site (they only call these three methods).
 */
@Injectable()
export class MetricsService {
  private readonly counters = new Map<string, number>();
  private readonly gauges = new Map<string, number>();
  private readonly histograms = new Map<string, HistogramStats>();

  incrementCounter(name: string, value = 1) {
    this.counters.set(name, (this.counters.get(name) ?? 0) + value);
  }

  setGauge(name: string, value: number) {
    this.gauges.set(name, value);
  }

  observeHistogram(name: string, value: number) {
    const existing = this.histograms.get(name);
    if (!existing) {
      this.histograms.set(name, { count: 1, sum: value, min: value, max: value });
      return;
    }
    existing.count += 1;
    existing.sum += value;
    existing.min = Math.min(existing.min, value);
    existing.max = Math.max(existing.max, value);
  }

  snapshot() {
    return {
      counters: Object.fromEntries(this.counters),
      gauges: Object.fromEntries(this.gauges),
      histograms: Object.fromEntries(
        [...this.histograms.entries()].map(([name, stats]) => [
          name,
          { ...stats, avg: stats.count ? stats.sum / stats.count : 0 },
        ]),
      ),
    };
  }

  renderPrometheus(): string {
    const lines: string[] = [];
    for (const [name, value] of this.counters) {
      lines.push(`# TYPE ${name} counter`, `${name} ${value}`);
    }
    for (const [name, value] of this.gauges) {
      lines.push(`# TYPE ${name} gauge`, `${name} ${value}`);
    }
    for (const [name, stats] of this.histograms) {
      lines.push(
        `# TYPE ${name} summary`,
        `${name}_count ${stats.count}`,
        `${name}_sum ${stats.sum}`,
        `${name}_min ${stats.min}`,
        `${name}_max ${stats.max}`,
      );
    }
    return lines.join('\n') + '\n';
  }
}
