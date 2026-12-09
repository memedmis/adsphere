import { ProductionInfoService } from '@/modules/enterprise/services/production-info.service';
import { FileStorageService } from '@/modules/enterprise/services/file-storage.service';

describe('ProductionInfoService', () => {
  it('returns runtime environment info', () => {
    const service = new ProductionInfoService();
    const info = service.getInfo();
    expect(info.nodeVersion).toBeDefined();
    expect(info.environment).toBeDefined();
    expect(typeof info.uptimeSeconds).toBe('number');
  });
});

describe('FileStorageService', () => {
  it('ensures storage directories exist', () => {
    const service = new FileStorageService();
    expect(service.getExportPath('test.csv')).toContain('exports');
    expect(service.getBackupPath('backup.db')).toContain('backups');
  });
});
