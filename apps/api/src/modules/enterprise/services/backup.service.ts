import { Injectable } from '@nestjs/common';
import { BackupType } from '@prisma/client';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { isPostgresDatabase } from '@/infrastructure/database/database.config';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { FileStorageService } from './file-storage.service';

const execFileAsync = promisify(execFile);

@Injectable()
export class BackupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly fileStorage: FileStorageService,
  ) {}

  async createBackup(userId: string, organizationId?: string, type: BackupType = BackupType.MANUAL) {
    if (organizationId) await this.organizationAccess.verifyAccess(organizationId, userId);

    if (isPostgresDatabase()) {
      const dbUrl = process.env.DATABASE_URL;
      if (!dbUrl) throw new Error('DATABASE_URL is not configured');

      const filename = `backup-${Date.now()}.sql`;
      const dest = this.fileStorage.getBackupPath(filename);
      await execFileAsync('pg_dump', [dbUrl, '-f', dest]);
      const sizeBytes = fs.statSync(dest).size;

      return this.prisma.backupRecord.create({
        data: { organizationId, type, filename, sizeBytes, createdBy: userId },
      });
    }

    const dbUrl = process.env.DATABASE_URL || '';
    if (!dbUrl.startsWith('file:')) {
      throw new Error(
        'Manual backup supports SQLite dev database or PostgreSQL (pg_dump). Use deploy/scripts/backup.sh on Ubuntu.',
      );
    }

    const source = path.resolve(process.cwd(), 'prisma', 'dev.db');
    const filename = `backup-${Date.now()}.db`;
    const dest = this.fileStorage.getBackupPath(filename);
    fs.copyFileSync(source, dest);
    const sizeBytes = fs.statSync(dest).size;

    return this.prisma.backupRecord.create({
      data: { organizationId, type, filename, sizeBytes, createdBy: userId },
    });
  }

  async listHistory(organizationId: string | undefined, userId: string) {
    if (organizationId) await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.backupRecord.findMany({
      where: organizationId ? { organizationId } : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async restore(backupId: string, userId: string) {
    const backup = await this.prisma.backupRecord.findUnique({ where: { id: backupId } });
    if (!backup) throw new Error('Backup not found');
    if (backup.organizationId) {
      await this.organizationAccess.verifyAccess(backup.organizationId, userId);
    }

    if (isPostgresDatabase()) {
      throw new Error('PostgreSQL restore: deploy/scripts/restore.sh kullanın veya psql ile SQL dosyasını içe aktarın.');
    }

    const source = this.fileStorage.getBackupPath(backup.filename);
    const dest = path.resolve(process.cwd(), 'prisma', 'dev.db');
    fs.copyFileSync(source, dest);
    return { restored: true, backupId };
  }
}
