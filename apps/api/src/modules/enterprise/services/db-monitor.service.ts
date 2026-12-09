import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { isPostgresDatabase, isSqliteDatabase } from '@/infrastructure/database/database.config';
import fs from 'fs';
import path from 'path';

@Injectable()
export class DbMonitorService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const databaseSize = await this.resolveDatabaseSizeBytes();

    const tables = [
      'google_ads_campaigns',
      'google_ads_keywords',
      'ga4_daily_metrics',
      'sync_logs',
      'audit_logs',
      'app_logs',
      'error_logs',
      'persons',
      'timeline_entries',
    ];

    const tableStats = await Promise.all(
      tables.map(async (table) => {
        try {
          if (isPostgresDatabase()) {
            const result = await this.prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
              `SELECT COUNT(*)::bigint as count FROM "${table}"`,
            );
            return { table, rows: Number(result[0]?.count || 0) };
          }

          const result = await this.prisma.$queryRawUnsafe<Array<{ count: number }>>(
            `SELECT COUNT(*) as count FROM ${table}`,
          );
          return { table, rows: Number(result[0]?.count || 0) };
        } catch {
          return { table, rows: 0 };
        }
      }),
    );

    const slowQueries = await this.prisma.performanceMetric.findMany({
      orderBy: { durationMs: 'desc' },
      take: 10,
    });

    return {
      databaseProvider: isPostgresDatabase() ? 'postgresql' : isSqliteDatabase() ? 'sqlite' : 'unknown',
      databaseSizeBytes: databaseSize,
      tableStats,
      slowQueries: slowQueries.map((q) => ({
        endpoint: q.endpoint,
        method: q.method,
        durationMs: q.durationMs,
        at: q.createdAt,
      })),
      poolStatus: 'connected',
      connectionCount: 1,
    };
  }

  private async resolveDatabaseSizeBytes(): Promise<number> {
    if (isPostgresDatabase()) {
      try {
        const result = await this.prisma.$queryRaw<Array<{ size: bigint }>>`
          SELECT pg_database_size(current_database()) as size
        `;
        return Number(result[0]?.size || 0);
      } catch {
        return 0;
      }
    }

    const dbUrl = process.env.DATABASE_URL || '';
    if (!dbUrl.startsWith('file:')) return 0;

    const filePath = dbUrl.replace('file:', '');
    const resolved = path.resolve(process.cwd(), 'prisma', path.basename(filePath));
    if (fs.existsSync(resolved)) {
      return fs.statSync(resolved).size;
    }
    return 0;
  }
}
