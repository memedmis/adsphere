import { Global, Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EnterpriseCacheService } from './enterprise-cache.service';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';

@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const ttl = parseInt(config.get('CACHE_TTL_SECONDS') || '300', 10) * 1000;

        if (!isRedisEnabled()) {
          return { ttl };
        }

        try {
          const { redisStore } = await import('cache-manager-ioredis-yet');
          const store = await redisStore({
            host: config.get('REDIS_HOST') || 'localhost',
            port: parseInt(config.get('REDIS_PORT') || '6379', 10),
            ttl,
            connectTimeout: 2000,
            maxRetriesPerRequest: 1,
          });
          return { store, ttl };
        } catch {
          return { ttl };
        }
      },
    }),
  ],
  providers: [EnterpriseCacheService],
  exports: [CacheModule, EnterpriseCacheService],
})
export class EnterpriseCacheModule {}
