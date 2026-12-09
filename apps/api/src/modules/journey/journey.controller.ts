import { Controller, Get, Param, Query } from '@nestjs/common';
import { JourneyService } from './journey.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('journey')
export class JourneyController {
  constructor(private readonly journeyService: JourneyService) {}

  @Get('persons/:organizationId')
  listPersons(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
    @Query('search') search?: string,
    @Query('page') page?: string,
  ) {
    return this.journeyService.listPersons(
      organizationId,
      user.id,
      search,
      page ? parseInt(page, 10) : 1,
    );
  }

  @Get('person/:personId')
  getPersonJourney(@Param('personId') personId: string, @CurrentUser() user: RequestUser) {
    return this.journeyService.getPersonJourney(personId, user.id);
  }
}
