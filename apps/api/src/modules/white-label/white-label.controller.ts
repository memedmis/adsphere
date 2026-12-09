import { Controller, Get, Param, Put, Body } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { WhiteLabelService } from './white-label.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/auth.decorator';

class UpdateBrandingDto {
  @IsOptional() @IsString() logoUrl?: string;
  @IsOptional() @IsString() faviconUrl?: string;
  @IsOptional() @IsString() primaryColor?: string;
  @IsOptional() @IsString() loginTitle?: string;
  @IsOptional() @IsString() loginSubtitle?: string;
}

@Controller('white-label')
export class WhiteLabelController {
  constructor(private readonly whiteLabelService: WhiteLabelService) {}

  @Get(':organizationId')
  getBranding(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.whiteLabelService.getBranding(organizationId, user.id);
  }

  @Put(':organizationId')
  updateBranding(
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateBrandingDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.whiteLabelService.updateBranding(organizationId, user.id, dto);
  }

  @Public()
  @Get('public/:organizationId')
  getPublicBranding(@Param('organizationId') organizationId: string) {
    return this.whiteLabelService.getPublicBranding(organizationId);
  }
}
