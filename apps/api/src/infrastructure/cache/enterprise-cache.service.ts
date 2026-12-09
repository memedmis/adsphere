import { Injectable, Inject, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import type { Cache } from 'cache-manager';

@Injectable()
export class EnterpriseCacheService {
  private readonly logger = new Logger(EnterpriseCacheService.name);
  private readonly defaultTtlMs: number;
  private readonly versionTtlMs = 24 * 60 * 60 * 1000;

  constructor(
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    private readonly configService: ConfigService,
  ) {
    this.defaultTtlMs = parseInt(this.configService.get('CACHE_TTL_SECONDS') || '300', 10) * 1000;
  }

  private versionKey(organizationId: string) {
    return `adsphere:cache-version:${organizationId}`;
  }

  private async getOrgCacheVersion(organizationId: string): Promise<number> {
    const version = await this.cache.get<number>(this.versionKey(organizationId));
    return typeof version === 'number' ? version : 0;
  }

  private hashSuffix(suffix: string) {
    return createHash('sha256').update(suffix).digest('hex').slice(0, 16);
  }

  private key(namespace: string, organizationId: string, suffix = '', version?: number) {
    const v = version ?? 0;
    const hashedSuffix = suffix ? this.hashSuffix(suffix) : '';
    return `adsphere:${namespace}:${organizationId}:v${v}${hashedSuffix ? `:${hashedSuffix}` : ''}`;
  }

  async getOrSet<T>(
    namespace: string,
    organizationId: string,
    factory: () => Promise<T>,
    ttlMs = this.defaultTtlMs,
    suffix = '',
  ): Promise<T> {
    const version = await this.getOrgCacheVersion(organizationId);
    const cacheKey = this.key(namespace, organizationId, suffix, version);
    const cached = await this.cache.get<T>(cacheKey);
    if (cached !== undefined && cached !== null) return cached;

    const value = await factory();
    await this.cache.set(cacheKey, value, ttlMs);
    return value;
  }

  async invalidateOrganization(organizationId: string) {
    const nextVersion = (await this.getOrgCacheVersion(organizationId)) + 1;
    await this.cache.set(this.versionKey(organizationId), nextVersion, this.versionTtlMs);
    this.logger.log(`Cache invalidated for organization ${organizationId} (v${nextVersion})`);
  }

  async invalidateAccount(connectedAccountId: string) {
    await this.cache.del(`adsphere:account:${connectedAccountId}`);
  }

  getTtlSeconds(): number {
    return this.defaultTtlMs / 1000;
  }
}
