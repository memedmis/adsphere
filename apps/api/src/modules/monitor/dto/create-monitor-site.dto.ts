import { IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateMonitorSiteDto {
  @IsUrl({ require_protocol: true })
  url!: string;

  @IsOptional()
  @IsString()
  name?: string;
}

export class LinkAccountsDto {
  @IsOptional()
  @IsString()
  connectedAccountId?: string;

  @IsOptional()
  @IsString()
  ga4AccountId?: string;
}
