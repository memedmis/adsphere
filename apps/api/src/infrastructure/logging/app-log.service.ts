import { Injectable } from '@nestjs/common';
import { LogCategory } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class AppLogService {
  constructor(private readonly prisma: PrismaService) {}

  async write(category: LogCategory, level: string, message: string, context?: Record<string, unknown>) {
    return this.prisma.appLog.create({
      data: { category, level, message, context: context as object },
    });
  }
}
