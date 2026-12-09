import { Injectable } from '@nestjs/common';
import { LogCategory } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class LogManagementService {
  constructor(private readonly prisma: PrismaService) {}

  async list(filters: {
    category?: LogCategory;
    search?: string;
    page?: number;
    pageSize?: number;
    cursor?: string;
  }) {
    const pageSize = filters.pageSize || 50;
    const where = {
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.search ? { message: { contains: filters.search } } : {}),
      ...(filters.cursor ? { id: { lt: filters.cursor } } : {}),
    };

    const items = await this.prisma.appLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: pageSize + 1,
    });

    const hasMore = items.length > pageSize;
    const pageItems = hasMore ? items.slice(0, pageSize) : items;

    return {
      items: pageItems,
      nextCursor: hasMore ? pageItems[pageItems.length - 1]?.id : null,
    };
  }

  async exportLogs(category?: LogCategory) {
    return this.prisma.appLog.findMany({
      where: category ? { category } : {},
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });
  }
}
