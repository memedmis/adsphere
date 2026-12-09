import { Controller, Get, Param, Query } from '@nestjs/common';
import { SearchService } from './search.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get(':organizationId')
  search(
    @Param('organizationId') organizationId: string,
    @Query('q') query: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.searchService.search(organizationId, user.id, query || '');
  }
}
