import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Next,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Request, Response, NextFunction } from 'express';
import * as passport from 'passport';
import { AuthService } from './auth.service';
import { Public } from '@/common/decorators/auth.decorator';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import {
  RegisterDto,
  LoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  RefreshTokenDto,
  VerifyTwoFactorDto,
} from './dto/auth.dto';

const GOOGLE_SCOPES = [
  'email',
  'profile',
  'https://www.googleapis.com/auth/adwords',
  'https://www.googleapis.com/auth/analytics.readonly',
  'https://www.googleapis.com/auth/webmasters.readonly',
];

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('register')
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.authService.register(dto, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refreshTokens(dto.refreshToken, req.ip, req.headers['user-agent']);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Body() dto: RefreshTokenDto,
    @CurrentUser() user: RequestUser,
    @Req() req: Request,
  ) {
    return this.authService.logout(dto.refreshToken, user.id, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Get('me')
  async getProfile(@CurrentUser() user: RequestUser) {
    return this.authService.getProfile(user.id);
  }

  @Post('2fa/setup')
  async setupTwoFactor(@CurrentUser() user: RequestUser) {
    return this.authService.setupTwoFactor(user.id);
  }

  @Post('2fa/enable')
  async enableTwoFactor(@CurrentUser() user: RequestUser, @Body() dto: VerifyTwoFactorDto) {
    return this.authService.enableTwoFactor(user.id, dto);
  }

  @Post('2fa/disable')
  async disableTwoFactor(@CurrentUser() user: RequestUser, @Body() dto: VerifyTwoFactorDto) {
    return this.authService.disableTwoFactor(user.id, dto);
  }

  @Get('google/link-url')
  async getGoogleLinkUrl(
    @Query('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    const url = await this.authService.createGoogleLinkUrl(user.id, organizationId);
    return { url };
  }

  @Public()
  @Get('google')
  googleAuth(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction) {
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    passport.authenticate('google', {
      scope: GOOGLE_SCOPES,
      accessType: 'offline',
      prompt: 'consent',
      ...(state ? { state } : {}),
    })(req, res, next);
  }

  @Public()
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const result = req.user as {
      mode?: string;
      accessToken?: string;
      refreshToken?: string;
    };
    const appUrl = this.configService.get<string>('APP_URL', 'http://localhost:3000');

    if (result?.mode === 'link') {
      return res.redirect(`${appUrl}/dashboard/integrations?googleLinked=1`);
    }

    return res.redirect(`${appUrl}/auth/login`);
  }
}
