import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { IsString } from 'class-validator';
import { QuoteStatus } from '@prisma/client';
import { QuotesService } from './quotes.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class ImportCsvDto {
  @IsString()
  csv!: string;
}

@Controller('quotes')
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  @Get('setup/:organizationId')
  getSetup(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.quotesService.getSetup(organizationId, user.id);
  }

  @Get('item/:quoteId')
  getById(@Param('quoteId') quoteId: string, @CurrentUser() user: RequestUser) {
    return this.quotesService.getById(quoteId, user.id);
  }

  @Get(':organizationId')
  list(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('status') status?: QuoteStatus,
  ) {
    return this.quotesService.list(organizationId, user.id, status);
  }

  @Post('sync/:organizationId')
  syncFromApi(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.quotesService.syncFromApi(organizationId, user.id);
  }

  @Post('sync-bitrix/:organizationId')
  syncFromBitrix(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.quotesService.syncFromBitrix24(organizationId, user.id);
  }

  @Post('import-csv/:organizationId')
  importCsv(
    @Param('organizationId') organizationId: string,
    @Body() dto: ImportCsvDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.quotesService.importCsv(organizationId, user.id, dto.csv);
  }

  @Post('import/:organizationId')
  importSingle(
    @Param('organizationId') organizationId: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.quotesService.importSingle(organizationId, user.id, body);
  }
}
