import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { Organization, OrganizationType, UserRole } from '@prisma/client';

@Injectable()
export class OrganizationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    name: string;
    slug: string;
    type: OrganizationType;
    ownerId: string;
    parentId?: string;
  }): Promise<Organization> {
    const org = await this.prisma.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        type: data.type,
        parentId: data.parentId,
      },
    });

    await this.prisma.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: data.ownerId,
        role: data.type === 'AGENCY' ? 'AGENCY' : 'CLIENT',
      },
    });

    return org;
  }

  async findById(id: string) {
    return this.prisma.organization.findUnique({
      where: { id },
      include: { members: { include: { user: true } } },
    });
  }

  async findByUserId(userId: string) {
    return this.prisma.organization.findMany({
      where: { members: { some: { userId } } },
      include: { members: true, connectedAccounts: true },
    });
  }

  findMember(organizationId: string, userId: string) {
    return this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
  }

  listMembers(organizationId: string) {
    return this.prisma.organizationMember.findMany({
      where: { organizationId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            emailVerified: true,
            googleId: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  addMember(organizationId: string, userId: string, role: UserRole) {
    return this.prisma.organizationMember.create({
      data: { organizationId, userId, role },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            emailVerified: true,
            googleId: true,
            createdAt: true,
          },
        },
      },
    });
  }

  updateMemberRole(organizationId: string, userId: string, role: UserRole) {
    return this.prisma.organizationMember.update({
      where: { organizationId_userId: { organizationId, userId } },
      data: { role },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            emailVerified: true,
            googleId: true,
            createdAt: true,
          },
        },
      },
    });
  }

  removeMember(organizationId: string, userId: string) {
    return this.prisma.organizationMember.delete({
      where: { organizationId_userId: { organizationId, userId } },
    });
  }

  async findPrimaryOrganization() {
    return this.prisma.organization.findFirst({
      where: { type: 'CLIENT', parentId: null },
      orderBy: { createdAt: 'asc' },
    });
  }

  async generateUniqueSlug(name: string): Promise<string> {
    const base = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50);

    let slug = base;
    let counter = 1;
    while (await this.prisma.organization.findUnique({ where: { slug } })) {
      slug = `${base}-${counter++}`;
    }
    return slug;
  }
}
