import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
export class PersonRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.person.findUnique({ where: { id } });
  }

  findByOrganization(organizationId: string, options?: { search?: string; limit?: number; offset?: number }) {
    const search = options?.search?.trim();
    return this.prisma.person.findMany({
      where: {
        organizationId,
        ...(search
          ? {
              OR: [
                { displayName: { contains: search } },
                { primaryPhone: { contains: search.replace(/\D/g, '') } },
                { primaryEmail: { contains: search.toLowerCase() } },
                { externalContactId: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: { lastSeenAt: 'desc' },
      take: options?.limit ?? 50,
      skip: options?.offset ?? 0,
    });
  }

  countByOrganization(organizationId: string, search?: string) {
    const q = search?.trim();
    return this.prisma.person.count({
      where: {
        organizationId,
        ...(q
          ? {
              OR: [
                { displayName: { contains: q } },
                { primaryPhone: { contains: q.replace(/\D/g, '') } },
                { primaryEmail: { contains: q.toLowerCase() } },
              ],
            }
          : {}),
      },
    });
  }

  create(data: {
    organizationId: string;
    displayName?: string;
    primaryPhone?: string;
    primaryEmail?: string;
    externalContactId?: string;
    firstSeenAt?: Date;
    lastSeenAt?: Date;
    metadata?: Record<string, unknown>;
  }) {
    return this.prisma.person.create({
      data: {
        organizationId: data.organizationId,
        displayName: data.displayName,
        primaryPhone: data.primaryPhone,
        primaryEmail: data.primaryEmail,
        externalContactId: data.externalContactId,
        firstSeenAt: data.firstSeenAt,
        lastSeenAt: data.lastSeenAt,
        metadata: data.metadata as object | undefined,
      },
    });
  }

  update(id: string, data: Prisma.PersonUpdateInput) {
    return this.prisma.person.update({
      where: { id },
      data,
    });
  }
}
