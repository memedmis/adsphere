import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentRepository } from './repositories/payment.repository';
import { PaymentApiService } from './services/payment-api.service';
import { IdentityModule } from '../identity/identity.module';
import { EventsModule } from '../events/events.module';
import { CommonModule } from '../common/common.module';
import { AttributionModule } from '../attribution/attribution.module';

@Module({
  imports: [CommonModule, IdentityModule, EventsModule, AttributionModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentRepository, PaymentApiService],
  exports: [PaymentsService, PaymentRepository, PaymentApiService],
})
export class PaymentsModule {}
