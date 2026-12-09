import { Controller, Get, Param } from '@nestjs/common';
import { HealthScoreService } from './health-score.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

@Controller('health-score')
export class HealthScoreController {
  constructor(private readonly healthScoreService: HealthScoreService) {}

  @Get(':organizationId')
  getHealth(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.healthScoreService.getHealthScore(organizationId, user.id);
  }
}
