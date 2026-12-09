import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class ApiMonitorService {
  private readonly logger = new Logger(ApiMonitorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private async probe(name: string, check: () => Promise<{ ok: boolean; statusCode?: number }>) {
    const start = Date.now();
    try {
      const result = await check();
      const latencyMs = Date.now() - start;
      const status = result.ok ? 'up' : 'down';
      await this.prisma.apiHealthSnapshot.create({
        data: { service: name, status, latencyMs, statusCode: result.statusCode },
      });
      return { service: name, status, latencyMs, statusCode: result.statusCode };
    } catch (error) {
      const latencyMs = Date.now() - start;
      await this.prisma.apiHealthSnapshot.create({
        data: { service: name, status: 'down', latencyMs },
      });
      return { service: name, status: 'down', latencyMs, error: error instanceof Error ? error.message : 'failed' };
    }
  }

  async checkAll() {
    const checks = await Promise.all([
      this.probe('redis', async () => {
        const redis = new Redis({
          host: this.configService.get('REDIS_HOST') || 'localhost',
          port: parseInt(this.configService.get('REDIS_PORT') || '6379', 10),
          connectTimeout: 2000,
          maxRetriesPerRequest: 1,
        });
        await redis.ping();
        redis.disconnect();
        return { ok: true, statusCode: 200 };
      }),
      this.probe('postgresql', async () => {
        await this.prisma.$queryRaw`SELECT 1`;
        return { ok: true, statusCode: 200 };
      }),
      this.probe('openai', async () => ({
        ok: Boolean(this.configService.get('OPENAI_API_KEY')),
        statusCode: this.configService.get('OPENAI_API_KEY') ? 200 : 503,
      })),
      this.probe('smtp', async () => ({
        ok: Boolean(this.configService.get('SMTP_HOST')),
        statusCode: this.configService.get('SMTP_HOST') ? 200 : 503,
      })),
      this.probe('google', async () => ({
        ok: Boolean(this.configService.get('GOOGLE_CLIENT_ID')),
        statusCode: this.configService.get('GOOGLE_CLIENT_ID') ? 200 : 503,
      })),
      this.probe('ga4', async () => ({
        ok: Boolean(this.configService.get('GOOGLE_CLIENT_ID')),
        statusCode: this.configService.get('GOOGLE_CLIENT_ID') ? 200 : 503,
      })),
      this.probe('search-console', async () => ({
        ok: Boolean(this.configService.get('GOOGLE_CLIENT_ID')),
        statusCode: this.configService.get('GOOGLE_CLIENT_ID') ? 200 : 503,
      })),
      this.probe('meta', async () => ({
        ok: Boolean(this.configService.get('META_APP_ID')),
        statusCode: this.configService.get('META_APP_ID') ? 200 : 503,
      })),
      this.probe('clarity', async () => ({
        ok: Boolean(
          this.configService.get('CLARITY_API_TOKEN') &&
            this.configService.get('CLARITY_PROJECT_ID'),
        ),
        statusCode:
          this.configService.get('CLARITY_API_TOKEN') &&
          this.configService.get('CLARITY_PROJECT_ID')
            ? 200
            : 503,
      })),
    ]);

    return { checkedAt: new Date().toISOString(), services: checks };
  }

  async getLatest() {
    const services = [
      'redis',
      'postgresql',
      'openai',
      'smtp',
      'google',
      'ga4',
      'search-console',
      'meta',
      'clarity',
    ];
    const latest = await Promise.all(
      services.map(async (service) => {
        const snap = await this.prisma.apiHealthSnapshot.findFirst({
          where: { service },
          orderBy: { checkedAt: 'desc' },
        });
        return snap || { service, status: 'unknown', latencyMs: 0 };
      }),
    );
    return latest;
  }
}
