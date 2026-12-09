import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import { Profile } from 'passport-google-oauth20';
import { Request } from 'express';
import { UserRole, AuditAction } from '@prisma/client';
import { UserRepository, toAuthUser } from '@/modules/users/repositories/user.repository';
import { RefreshTokenRepository } from './repositories/refresh-token.repository';
import { PasswordResetRepository } from './repositories/password-reset.repository';
import { AuditLogRepository } from './repositories/audit-log.repository';
import { OrganizationRepository } from '@/modules/organizations/repositories/organization.repository';
import { ConnectedAccountRepository } from '@/modules/integrations/repositories/connected-account.repository';
import { IntegrationProvider } from '@prisma/client';
import { MailService } from '@/infrastructure/mail/mail.service';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import {
  RegisterDto,
  LoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  VerifyTwoFactorDto,
} from './dto/auth.dto';
import { JwtPayload } from './strategies/jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly refreshTokenRepository: RefreshTokenRepository,
    private readonly passwordResetRepository: PasswordResetRepository,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly organizationRepository: OrganizationRepository,
    private readonly connectedAccountRepository: ConnectedAccountRepository,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private isPublicRegistrationAllowed(): boolean {
    return this.configService.get<string>('ALLOW_PUBLIC_REGISTRATION', 'false') === 'true';
  }

  async register(dto: RegisterDto, ipAddress?: string, userAgent?: string) {
    if (!this.isPublicRegistrationAllowed()) {
      throw new ForbiddenException(
        'Hesap oluşturma kapalı. Yöneticiniz sizi panele davet etmelidir.',
      );
    }

    const existing = await this.userRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.userRepository.create({
      email: dto.email.toLowerCase(),
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      role: UserRole.AGENCY,
      emailVerified: false,
    });

    const orgName = dto.organizationName || `${dto.firstName}'s Organization`;
    const slug = await this.organizationRepository.generateUniqueSlug(orgName);
    const organization = await this.organizationRepository.create({
      name: orgName,
      slug,
      type: 'AGENCY',
      ownerId: user.id,
    });

    await this.auditLogRepository.create({
      userId: user.id,
      organizationId: organization.id,
      action: AuditAction.REGISTER,
      ipAddress,
      userAgent,
    });

    const tokens = await this.generateTokens(user.id, user.email, user.role, ipAddress, userAgent);
    return { user: toAuthUser(user), organization, ...tokens };
  }

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.userRepository.findByEmail(dto.email);
    if (!user || !user.passwordHash) {
      await this.prisma.failedLoginAttempt.create({
        data: { email: dto.email.toLowerCase(), ipAddress, userAgent },
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      await this.prisma.failedLoginAttempt.create({
        data: { email: dto.email.toLowerCase(), ipAddress, userAgent },
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.twoFactorEnabled) {
      if (!dto.twoFactorCode) {
        return { requiresTwoFactor: true };
      }
      const isValid = authenticator.verify({
        token: dto.twoFactorCode,
        secret: user.twoFactorSecret!,
      });
      if (!isValid) {
        throw new UnauthorizedException('Invalid two-factor code');
      }
    }

    await this.auditLogRepository.create({
      userId: user.id,
      action: AuditAction.LOGIN,
      ipAddress,
      userAgent,
    });

    const tokens = await this.generateTokens(user.id, user.email, user.role, ipAddress, userAgent);
    return { user: toAuthUser(user), ...tokens };
  }

  async createGoogleLinkUrl(userId: string, organizationId: string) {
    const orgs = await this.organizationRepository.findByUserId(userId);
    if (!orgs.some((org) => org.id === organizationId)) {
      throw new ForbiddenException('Access denied to this organization');
    }

    const state = this.jwtService.sign(
      { sub: userId, organizationId, mode: 'link' },
      { expiresIn: '10m' },
    );

    const apiUrl = this.configService.get<string>('API_URL', 'http://localhost:4000');
    return `${apiUrl}/api/v1/auth/google?state=${encodeURIComponent(state)}`;
  }

  private parseGoogleLinkState(state?: string): { sub: string; organizationId: string } | null {
    if (!state) return null;
    try {
      const payload = this.jwtService.verify<{
        sub: string;
        organizationId?: string;
        mode?: string;
      }>(state);
      if (payload.mode !== 'link' || !payload.organizationId) return null;
      return { sub: payload.sub, organizationId: payload.organizationId };
    } catch {
      return null;
    }
  }

  private async handleGoogleLink(
    linkState: { sub: string; organizationId: string },
    profile: Profile,
    req: Request,
    accessToken?: string,
    refreshToken?: string,
  ) {
    if (!refreshToken && !accessToken) {
      throw new BadRequestException('Google did not return OAuth tokens');
    }

    const orgs = await this.organizationRepository.findByUserId(linkState.sub);
    if (!orgs.some((org) => org.id === linkState.organizationId)) {
      throw new ForbiddenException('Access denied to this organization');
    }

    const googleId = profile.id;
    const email = profile.emails?.[0]?.value;

    await this.connectedAccountRepository.upsert({
      organizationId: linkState.organizationId,
      provider: IntegrationProvider.GOOGLE_ADS,
      externalAccountId: googleId,
      accountName: profile.displayName || email || googleId,
      accessToken: accessToken || refreshToken!,
      refreshToken,
      metadata: { type: 'oauth_credentials' },
    });

    const user = await this.userRepository.findById(linkState.sub);
    if (user && !user.googleId && email?.toLowerCase() === user.email.toLowerCase()) {
      await this.userRepository.update(user.id, {
        googleId,
        emailVerified: true,
        avatarUrl: profile.photos?.[0]?.value ?? user.avatarUrl,
      });
    }

    await this.auditLogRepository.create({
      userId: linkState.sub,
      action: AuditAction.GOOGLE_CONNECT,
      organizationId: linkState.organizationId,
      metadata: { provider: 'google', googleId },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return { mode: 'link' as const };
  }

  async handleGoogleLogin(
    profile: Profile,
    req: Request,
    accessToken?: string,
    refreshToken?: string,
  ) {
    const linkState = this.parseGoogleLinkState(
      typeof req.query.state === 'string' ? req.query.state : undefined,
    );
    if (!linkState) {
      return { mode: 'login_disabled' as const };
    }

    return this.handleGoogleLink(linkState, profile, req, accessToken, refreshToken);
  }

  async refreshTokens(refreshToken: string, ipAddress?: string, userAgent?: string) {
    const stored = await this.refreshTokenRepository.findByToken(refreshToken);
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    await this.refreshTokenRepository.revoke(refreshToken);

    const user = await this.userRepository.findById(stored.userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return this.generateTokens(user.id, user.email, user.role, ipAddress, userAgent);
  }

  async logout(refreshToken: string, userId: string, ipAddress?: string, userAgent?: string) {
    if (refreshToken) {
      await this.refreshTokenRepository.revoke(refreshToken);
    }
    await this.auditLogRepository.create({
      userId,
      action: AuditAction.LOGOUT,
      ipAddress,
      userAgent,
    });
    return { message: 'Logged out successfully' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.userRepository.findByEmail(dto.email);
    if (!user) {
      return { message: 'If the email exists, a reset link has been sent' };
    }

    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 3600000);
    await this.passwordResetRepository.create({ token, userId: user.id, expiresAt });

    const appUrl = this.configService.get<string>('APP_URL', 'http://localhost:3000');
    const resetUrl = `${appUrl}/auth/reset-password?token=${token}`;
    await this.mailService.sendPasswordResetEmail(user.email, resetUrl);

    return { message: 'If the email exists, a reset link has been sent' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const resetToken = await this.passwordResetRepository.findByToken(dto.token);
    if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    await this.userRepository.update(resetToken.userId, { passwordHash });
    await this.passwordResetRepository.markUsed(resetToken.id);
    await this.refreshTokenRepository.revokeAllForUser(resetToken.userId);

    await this.auditLogRepository.create({
      userId: resetToken.userId,
      action: AuditAction.PASSWORD_RESET,
    });

    return { message: 'Password reset successfully' };
  }

  async setupTwoFactor(userId: string) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    if (user.twoFactorEnabled) {
      throw new BadRequestException('Two-factor authentication is already enabled');
    }

    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(user.email, 'AdSphere', secret);
    const qrCode = await QRCode.toDataURL(otpauth);

    await this.userRepository.update(userId, { twoFactorSecret: secret });

    return { secret, qrCode };
  }

  async enableTwoFactor(userId: string, dto: VerifyTwoFactorDto) {
    const user = await this.userRepository.findById(userId);
    if (!user || !user.twoFactorSecret) {
      throw new BadRequestException('Two-factor setup not initiated');
    }

    const isValid = authenticator.verify({ token: dto.code, secret: user.twoFactorSecret });
    if (!isValid) {
      throw new BadRequestException('Invalid verification code');
    }

    await this.userRepository.updateTwoFactor(userId, user.twoFactorSecret, true);
    await this.auditLogRepository.create({
      userId,
      action: AuditAction.TWO_FACTOR_ENABLE,
    });

    return { message: 'Two-factor authentication enabled' };
  }

  async disableTwoFactor(userId: string, dto: VerifyTwoFactorDto) {
    const user = await this.userRepository.findById(userId);
    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      throw new BadRequestException('Two-factor authentication is not enabled');
    }

    const isValid = authenticator.verify({ token: dto.code, secret: user.twoFactorSecret });
    if (!isValid) {
      throw new BadRequestException('Invalid verification code');
    }

    await this.userRepository.updateTwoFactor(userId, null, false);
    await this.auditLogRepository.create({
      userId,
      action: AuditAction.TWO_FACTOR_DISABLE,
    });

    return { message: 'Two-factor authentication disabled' };
  }

  async getProfile(userId: string) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return toAuthUser(user);
  }

  private async generateTokens(
    userId: string,
    email: string,
    role: UserRole,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const payload: JwtPayload = { sub: userId, email, role };

    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m');
    const refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: accessExpiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
    });

    const refreshToken = uuidv4();
    const refreshExpiresMs = this.parseExpiry(refreshExpiresIn);
    await this.refreshTokenRepository.create({
      token: refreshToken,
      userId,
      expiresAt: new Date(Date.now() + refreshExpiresMs),
      ipAddress,
      userAgent,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.parseExpiry(accessExpiresIn) / 1000,
    };
  }

  private parseExpiry(expiry: string): number {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) return 900000;
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    return value * (multipliers[unit] || 60000);
  }
}
