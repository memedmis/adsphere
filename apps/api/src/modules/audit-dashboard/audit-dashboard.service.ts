import { Injectable } from '@nestjs/common';

import { AuditAction } from '@prisma/client';

import { PrismaService } from '@/infrastructure/database/prisma.service';

import { OrganizationAccessService } from '@/modules/common/organization-access.service';



@Injectable()

export class AuditDashboardService {

  constructor(

    private readonly prisma: PrismaService,

    private readonly organizationAccess: OrganizationAccessService,

  ) {}



  async listLogs(

    organizationId: string,

    userId: string,

    filters: { action?: AuditAction; search?: string; page?: number; pageSize?: number },

  ) {

    await this.organizationAccess.verifyAccess(organizationId, userId);

    const page = filters.page || 1;

    const pageSize = filters.pageSize || 25;



    const where = {

      organizationId,

      ...(filters.action ? { action: filters.action } : {}),

      ...(filters.search

        ? {

            OR: [

              { resource: { contains: filters.search } },

              { ipAddress: { contains: filters.search } },

              { userAgent: { contains: filters.search } },

            ],

          }

        : {}),

    };



    const [items, total] = await Promise.all([

      this.prisma.auditLog.findMany({

        where,

        include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },

        orderBy: { createdAt: 'desc' },

        skip: (page - 1) * pageSize,

        take: pageSize,

      }),

      this.prisma.auditLog.count({ where }),

    ]);



    return {

      items: items.map((log) => ({

        id: log.id,

        who: log.user

          ? `${log.user.firstName} ${log.user.lastName} (${log.user.email})`

          : 'Sistem',

        action: log.action,

        resource: log.resource,

        resourceId: log.resourceId,

        when: log.createdAt,

        ip: log.ipAddress,

        browser: log.userAgent,

        os: log.os,

        country: log.country,

        oldValue: log.oldValue,

        newValue: log.newValue,

        metadata: log.metadata,

      })),

      total,

      page,

      pageSize,

      totalPages: Math.ceil(total / pageSize),

    };

  }



  async getDetail(organizationId: string, logId: string, userId: string) {

    await this.organizationAccess.verifyAccess(organizationId, userId);

    const log = await this.prisma.auditLog.findUnique({

      where: { id: logId },

      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },

    });

    if (!log || log.organizationId !== organizationId) {

      throw new Error('Audit log not found');

    }

    return log;

  }

}


