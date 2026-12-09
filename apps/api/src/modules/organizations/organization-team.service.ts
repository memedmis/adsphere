import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { UserRepository } from '@/modules/users/repositories/user.repository';
import { OrganizationRepository } from './repositories/organization.repository';
import { InviteTeamMemberDto, UpdateTeamMemberDto } from './dto/team.dto';

const MANAGER_ROLES = new Set<UserRole>([UserRole.SUPER_ADMIN, UserRole.AGENCY, UserRole.CLIENT]);

@Injectable()
export class OrganizationTeamService {
  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly organizationRepository: OrganizationRepository,
    private readonly userRepository: UserRepository,
  ) {}

  async listMembers(organizationId: string, requesterId: string) {
    await this.assertCanManageTeam(organizationId, requesterId);
    const members = await this.organizationRepository.listMembers(organizationId);
    return members.map((member) => ({
      id: member.id,
      userId: member.userId,
      organizationRole: member.role,
      joinedAt: member.createdAt,
      user: member.user,
    }));
  }

  async inviteMember(organizationId: string, requesterId: string, dto: InviteTeamMemberDto) {
    await this.assertCanManageTeam(organizationId, requesterId);

    const email = dto.email.toLowerCase();
    let user = await this.userRepository.findByEmail(email);
    let created = false;
    if (user) {
      const existing = await this.organizationRepository.findMember(organizationId, user.id);
      if (existing) {
        throw new ConflictException('Bu kullanıcı zaten organizasyona ekli');
      }
    } else {
      const passwordHash = await bcrypt.hash(dto.password, 12);
      user = await this.userRepository.create({
        email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName ?? '',
        role: dto.role,
        emailVerified: false,
      });
      created = true;
    }

    const member = await this.organizationRepository.addMember(organizationId, user.id, dto.role);

    return {
      id: member.id,
      userId: member.userId,
      organizationRole: member.role,
      joinedAt: member.createdAt,
      user: member.user,
      created,
    };
  }

  async updateMember(organizationId: string, requesterId: string, memberUserId: string, dto: UpdateTeamMemberDto) {
    await this.assertCanManageTeam(organizationId, requesterId);

    if (memberUserId === requesterId) {
      throw new BadRequestException('Kendi rolünüzü buradan değiştiremezsiniz');
    }

    const member = await this.organizationRepository.findMember(organizationId, memberUserId);
    if (!member) throw new NotFoundException('Ekip üyesi bulunamadı');

    const updated = await this.organizationRepository.updateMemberRole(
      organizationId,
      memberUserId,
      dto.role,
    );

    await this.userRepository.update(memberUserId, { role: dto.role });

    return {
      id: updated.id,
      userId: updated.userId,
      organizationRole: updated.role,
      joinedAt: updated.createdAt,
      user: updated.user,
    };
  }

  async removeMember(organizationId: string, requesterId: string, memberUserId: string) {
    await this.assertCanManageTeam(organizationId, requesterId);

    if (memberUserId === requesterId) {
      throw new BadRequestException('Kendinizi organizasyondan kaldıramazsınız');
    }

    const member = await this.organizationRepository.findMember(organizationId, memberUserId);
    if (!member) throw new NotFoundException('Ekip üyesi bulunamadı');

    await this.organizationRepository.removeMember(organizationId, memberUserId);
    return { success: true };
  }

  private async assertCanManageTeam(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const member = await this.organizationRepository.findMember(organizationId, userId);
    if (!member || !MANAGER_ROLES.has(member.role)) {
      throw new ForbiddenException('Ekip yönetimi için yönetici yetkisi gerekir');
    }
  }
}
