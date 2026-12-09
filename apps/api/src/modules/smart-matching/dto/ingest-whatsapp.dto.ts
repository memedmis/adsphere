import {
  IsArray,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export class IngestWhatsAppDto {
  @IsString()
  phone!: string;

  @IsOptional()
  @IsString()
  displayName?: string;

  @IsOptional()
  @IsString()
  conversationId?: string;

  @IsOptional()
  @IsString()
  chatId?: string;

  @IsOptional()
  @IsISO8601()
  firstMessageAt?: string;

  @IsOptional()
  @IsISO8601()
  lastMessageAt?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  agentName?: string;

  @IsOptional()
  @IsString()
  crmId?: string;

  @IsOptional()
  @IsString()
  gclid?: string;

  @IsOptional()
  @IsString()
  fbclid?: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  visitorId?: string;

  @IsOptional()
  @IsString()
  utmCampaign?: string;

  @IsOptional()
  @IsString()
  landingUrl?: string;

  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;
}
