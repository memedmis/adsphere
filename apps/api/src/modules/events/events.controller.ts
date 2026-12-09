import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { EventsService } from './events.service';
import { IngestEventDto, IngestEventsBatchDto } from './dto/ingest-event.dto';
import { EventIngestGuard } from './guards/event-ingest.guard';
import { Public } from '@/common/decorators/auth.decorator';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Public()
  @UseGuards(EventIngestGuard)
  @Post('ingest/:organizationId')
  ingestPublic(
    @Param('organizationId') organizationId: string,
    @Body() dto: IngestEventDto,
  ) {
    return this.eventsService.ingest(organizationId, dto);
  }

  @Public()
  @UseGuards(EventIngestGuard)
  @Post('ingest/:organizationId/batch')
  ingestBatchPublic(
    @Param('organizationId') organizationId: string,
    @Body() dto: IngestEventsBatchDto,
  ) {
    return this.eventsService.ingestBatch(organizationId, dto.events);
  }

  @Post(':organizationId')
  ingestAuthenticated(
    @Param('organizationId') organizationId: string,
    @Body() dto: IngestEventDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.eventsService.ingest(organizationId, dto, user.id);
  }

  @Get(':organizationId')
  listRecent(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('limit') limit?: string,
  ) {
    return this.eventsService.listRecent(
      organizationId,
      user.id,
      limit ? parseInt(limit, 10) : 50,
    );
  }
}
