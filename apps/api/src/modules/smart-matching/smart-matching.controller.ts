import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { Public } from '@/common/decorators/auth.decorator';
import { EventIngestGuard } from '@/modules/events/guards/event-ingest.guard';
import { MatchingCenterService } from './services/matching-center.service';
import { WhatsAppMatchingService } from './services/whatsapp-matching.service';
import { IngestWhatsAppDto } from './dto/ingest-whatsapp.dto';

@Controller('smart-matching')
export class SmartMatchingController {
  constructor(
    private readonly matchingCenterService: MatchingCenterService,
    private readonly whatsappMatchingService: WhatsAppMatchingService,
  ) {}

  @Get('center/:organizationId')
  getCenterOverview(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.matchingCenterService.getOverview(organizationId, user.id);
  }

  @Get('person/:personId')
  getPersonMatchDetail(
    @Param('personId') personId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.matchingCenterService.getPersonMatchDetail(personId, user.id);
  }

  @Public()
  @UseGuards(EventIngestGuard)
  @Post('whatsapp/:organizationId')
  ingestWhatsApp(
    @Param('organizationId') organizationId: string,
    @Body() dto: IngestWhatsAppDto,
  ) {
    return this.whatsappMatchingService.ingestConversation(organizationId, dto);
  }
}
