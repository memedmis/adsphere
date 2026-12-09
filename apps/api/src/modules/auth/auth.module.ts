import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { RefreshTokenRepository } from './repositories/refresh-token.repository';
import { PasswordResetRepository } from './repositories/password-reset.repository';
import { AuditLogRepository } from './repositories/audit-log.repository';
import { UsersModule } from '../users/users.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { ConnectedAccountModule } from '../integrations/connected-account.module';
import { MailModule } from '@/infrastructure/mail/mail.module';
import { assertUsableJwtSecret } from './utils/jwt-secret.util';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: assertUsableJwtSecret(configService.get<string>('JWT_ACCESS_SECRET')),
        signOptions: {
          expiresIn: configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m') as `${number}${'s' | 'm' | 'h' | 'd'}`,
        },
      }),
      inject: [ConfigService],
    }),
    UsersModule,
    OrganizationsModule,
    ConnectedAccountModule,
    MailModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    GoogleStrategy,
    RefreshTokenRepository,
    PasswordResetRepository,
    AuditLogRepository,
  ],
  exports: [AuthService, AuditLogRepository],
})
export class AuthModule {}
