import { Injectable, NotFoundException } from '@nestjs/common';
import { ErrorStatus } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class ErrorCenterService {
  constructor(private readonly prisma: PrismaService) {}

  async list(status?: ErrorStatus, page = 1, pageSize = 25) {
    const where = status ? { status } : {};
    const [items, total] = await Promise.all([
      this.prisma.errorLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.errorLog.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async resolve(id: string, status: ErrorStatus) {
    const error = await this.prisma.errorLog.findUnique({ where: { id } });
    if (!error) throw new NotFoundException('Error not found');
    return this.prisma.errorLog.update({
      where: { id },
      data: {
        status,
        resolvedAt: status !== ErrorStatus.OPEN ? new Date() : null,
      },
    });
  }
}
