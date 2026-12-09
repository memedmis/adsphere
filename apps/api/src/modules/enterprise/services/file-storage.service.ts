import { Injectable } from '@nestjs/common';
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'fs';
import { join, resolve } from 'path';

@Injectable()
export class FileStorageService {
  private readonly root: string;

  constructor() {
    this.root = resolve(process.cwd(), 'storage');
    this.ensureDir(this.root);
    this.ensureDir(join(this.root, 'exports'));
    this.ensureDir(join(this.root, 'backups'));
    this.ensureDir(join(this.root, 'logs-archive'));
  }

  private ensureDir(dir: string) {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }

  getExportPath(filename: string) {
    return join(this.root, 'exports', filename);
  }

  getBackupPath(filename: string) {
    return join(this.root, 'backups', filename);
  }

  cleanupOldExports(maxAgeDays = 30) {
    const dir = join(this.root, 'exports');
    const cutoff = Date.now() - maxAgeDays * 86400000;
    let removed = 0;
    for (const file of readdirSync(dir)) {
      const full = join(dir, file);
      const stat = statSync(full);
      if (stat.mtimeMs < cutoff) {
        unlinkSync(full);
        removed += 1;
      }
    }
    return { removed };
  }
}
