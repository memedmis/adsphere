import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CallsService } from './calls.service';
import { IngestCallDto } from './dto/ingest-call.dto';
import { EventIngestGuard } from '@/modules/events/guards/event-ingest.guard';
import { Public } from '@/common/decorators/auth.decorator';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('calls')
export class CallsController {
  constructor(private readonly callsService: CallsService) {}

  @Public()
  @UseGuards(EventIngestGuard)
  @Post('ingest/:organizationId')
  ingestPublic(
    @Param('organizationId') organizationId: string,
    @Body() dto: IngestCallDto,
  ) {
    return this.callsService.ingest(organizationId, dto);
  }

  @Post(':organizationId')
  ingestAuthenticated(
    @Param('organizationId') organizationId: string,
    @Body() dto: IngestCallDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.callsService.ingest(organizationId, dto, user.id);
  }

  @Get('stats/:organizationId')
  getStats(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('days') days?: string,
  ) {
    return this.callsService.getStats(
      organizationId,
      user.id,
      days ? parseInt(days, 10) : 30,
    );
  }

  @Get(':organizationId')
  listRecent(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('limit') limit?: string,
  ) {
    return this.callsService.listRecent(
      organizationId,
      user.id,
      limit ? parseInt(limit, 10) : 50,
    );
  }
}
