import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class PerformanceAnalyzerService {
  constructor(private readonly prisma: PrismaService) {}

  async getMetrics() {
    const mem = process.memoryUsage();
    const recent = await this.prisma.performanceMetric.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const byEndpoint = new Map<string, { total: number; count: number; max: number }>();
    for (const metric of recent) {
      const key = `${metric.method} ${metric.endpoint}`;
      const existing = byEndpoint.get(key) || { total: 0, count: 0, max: 0 };
      existing.total += metric.durationMs;
      existing.count += 1;
      existing.max = Math.max(existing.max, metric.durationMs);
      byEndpoint.set(key, existing);
    }

    const slowEndpoints = Array.from(byEndpoint.entries())
      .map(([endpoint, stats]) => ({
        endpoint,
        avgMs: stats.count > 0 ? Math.round(stats.total / stats.count) : 0,
        maxMs: stats.max,
        requests: stats.count,
      }))
      .sort((a, b) => b.avgMs - a.avgMs)
      .slice(0, 15);

    return {
      memory: {
        rssMb: Math.round(mem.rss / 1024 / 1024),
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
      },
      uptimeSeconds: Math.round(process.uptime()),
      eventLoopLagMs: 0,
      slowEndpoints,
      recentRequests: recent.slice(0, 20),
    };
  }
}
