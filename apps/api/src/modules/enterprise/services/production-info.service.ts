import { Injectable } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';

const startedAt = Date.now();

@Injectable()
export class ProductionInfoService {
  getInfo() {
    const gitCommit = 'unknown';
    let buildTime = 'unknown';
    try {
      const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf-8'));
      buildTime = pkg.buildTime || buildTime;
    } catch {
      // ignore
    }

    return {
      nodeVersion: process.version,
      appVersion: process.env.npm_package_version || '0.1.0',
      buildVersion: process.env.BUILD_VERSION || 'dev',
      gitCommit: process.env.GIT_COMMIT || gitCommit,
      buildTime: process.env.BUILD_TIME || buildTime,
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      environment: process.env.NODE_ENV || 'development',
      cacheTtlSeconds: process.env.CACHE_TTL_SECONDS || '300',
    };
  }
}
