import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataQualityService } from './data-quality.service';

@Injectable()
export class DataQualitySchedulerService {
  private readonly logger = new Logger(DataQualitySchedulerService.name);
  private running = false;

  constructor(private readonly dataQualityService: DataQualityService) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runNightlyQualityChecks() {
    if (this.running) {
      this.logger.warn('Nightly data quality skipped — previous run still active');
      return;
    }

    this.running = true;
    try {
      await this.dataQualityService.runNightlyForAllOrganizations();
    } catch (error) {
      this.logger.error(
        'Nightly data quality job failed',
        error instanceof Error ? error.message : error,
      );
    } finally {
      this.running = false;
    }
  }
}
