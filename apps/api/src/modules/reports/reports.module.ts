import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { MonthEndSummaryService } from './month-end-summary.service';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [CommonModule],
  controllers: [ReportsController],
  providers: [ReportsService, MonthEndSummaryService],
  exports: [ReportsService, MonthEndSummaryService],
})
export class ReportsModule {}
