import Redis from 'ioredis';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

function loadEnvFile(path: string) {
  if (!existsSync(path)) return;
  const content = readFileSync(path, 'utf8');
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
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(resolve(process.cwd(), '.env'));
loadEnvFile(resolve(process.cwd(), 'apps/api/.env'));
loadEnvFile(resolve(__dirname, '../../../.env'));
loadEnvFile(resolve(__dirname, '../../.env'));

export function isRedisEnabled(): boolean {
  return process.env.REDIS_ENABLED !== 'false';
}

export function getRedisConnectionOptions() {
  const password = process.env.REDIS_PASSWORD?.trim();

  return {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    ...(password ? { password } : {}),
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    retryStrategy: (times: number) => (times > 2 ? null : Math.min(times * 300, 1000)),
  };
}

export async function probeRedis(): Promise<{ status: 'ok' | 'disabled' | 'error'; message?: string }> {
  if (!isRedisEnabled()) {
    return { status: 'disabled', message: 'REDIS_ENABLED=false' };
  }

  const redis = new Redis(getRedisConnectionOptions());
  try {
    await redis.connect();
    const pong = await redis.ping();
    return { status: pong === 'PONG' ? 'ok' : 'error', message: pong };
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Redis ping failed',
    };
  } finally {
    redis.disconnect();
  }
}
