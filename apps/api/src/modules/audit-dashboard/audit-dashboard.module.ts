import { Module } from '@nestjs/common';
import { AuditDashboardController } from './audit-dashboard.controller';
import { AuditDashboardService } from './audit-dashboard.service';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [CommonModule],
  controllers: [AuditDashboardController],
  providers: [AuditDashboardService],
})
export class AuditDashboardModule {}
