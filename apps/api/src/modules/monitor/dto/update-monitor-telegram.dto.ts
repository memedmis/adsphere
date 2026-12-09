import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdateMonitorTelegramDto {
  @IsOptional()
  @IsString()
  chatId?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
