import { UserRole } from '@prisma/client';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

const TEAM_ROLES = [UserRole.CLIENT, UserRole.VIEWER, UserRole.AGENCY] as const;

export class InviteTeamMemberDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  firstName!: string;

  @IsString()
  @IsOptional()
  lastName?: string;

  @IsEnum(TEAM_ROLES)
  role!: (typeof TEAM_ROLES)[number];

  @IsString()
  @MinLength(8)
  password!: string;
}

export class UpdateTeamMemberDto {
  @IsEnum(TEAM_ROLES)
  role!: (typeof TEAM_ROLES)[number];
}
