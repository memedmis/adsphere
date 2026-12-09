import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { IsString } from 'class-validator';
import { PaymentStatus } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class ImportCsvDto {
  @IsString()
  csv!: string;
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('setup/:organizationId')
  getSetup(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.paymentsService.getSetup(organizationId, user.id);
  }

  @Get('item/:paymentId')
  getById(@Param('paymentId') paymentId: string, @CurrentUser() user: RequestUser) {
    return this.paymentsService.getById(paymentId, user.id);
  }

  @Get(':organizationId')
  list(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('status') status?: PaymentStatus,
  ) {
    return this.paymentsService.list(organizationId, user.id, status);
  }

  @Post('sync/:organizationId')
  syncFromApi(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.paymentsService.syncFromApi(organizationId, user.id);
  }

  @Post('import-csv/:organizationId')
  importCsv(
    @Param('organizationId') organizationId: string,
    @Body() dto: ImportCsvDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.paymentsService.importCsv(organizationId, user.id, dto.csv);
  }

  @Post('import/:organizationId')
  importSingle(
    @Param('organizationId') organizationId: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.paymentsService.importSingle(organizationId, user.id, body);
  }
}
