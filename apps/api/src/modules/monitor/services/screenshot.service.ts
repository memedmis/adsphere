import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class ScreenshotService {
  constructor(private readonly configService: ConfigService) {}

  getEvidenceDir(): string {
    const dir = this.configService.get<string>('MONITOR_EVIDENCE_DIR') ?? path.join(process.cwd(), 'uploads', 'monitor-evidence');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  async saveFromPath(sourcePath: string, healthCheckId: string): Promise<string> {
    const dir = this.getEvidenceDir();
    const filename = `${healthCheckId}.png`;
    const dest = path.join(dir, filename);
    if (sourcePath !== dest && fs.existsSync(sourcePath)) {
      fs.copyFileSync(sourcePath, dest);
    }
    return filename;
  }

  resolveFilePath(filename: string): string | null {
    const full = path.join(this.getEvidenceDir(), path.basename(filename));
    return fs.existsSync(full) ? full : null;
  }
}
