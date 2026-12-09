import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { EmailIngestionService } from './services/email-ingestion.service';

class IngestRawMailDto {
  @IsOptional()
  @IsString()
  messageId?: string;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  fromAddress?: string;

  @IsOptional()
  @IsString()
  receivedAt?: string;

  @IsString()
  body!: string;

  @IsOptional()
  @IsString()
  htmlBody?: string;

  @IsOptional()
  @IsString()
  parserId?: string;
}

@Controller('email-ingestion')
export class EmailIngestionController {
  constructor(private readonly emailIngestionService: EmailIngestionService) {}

  @Get('setup/:organizationId')
  getSetup(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.emailIngestionService.getSetup(organizationId, user.id);
  }

  @Get('messages/:organizationId')
  listMessages(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('limit') limit?: string,
  ) {
    return this.emailIngestionService.listRecent(
      organizationId,
      user.id,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Post('sync/:organizationId')
  syncInbox(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.emailIngestionService.syncInbox(organizationId, user.id);
  }

  @Post('ingest-raw/:organizationId')
  ingestRaw(
    @Param('organizationId') organizationId: string,
    @Body() dto: IngestRawMailDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.emailIngestionService.ingestRawMail(
      organizationId,
      user.id,
      {
        messageId: dto.messageId ?? `manual-${Date.now()}`,
        subject: dto.subject,
        fromAddress: dto.fromAddress,
        receivedAt: dto.receivedAt ? new Date(dto.receivedAt) : new Date(),
        rawBody: dto.body,
        textBody: dto.body,
        htmlBody: dto.htmlBody,
      },
      dto.parserId,
    );
  }
}
