import { Module, forwardRef } from '@nestjs/common';
import { QuotesController } from './quotes.controller';
import { QuotesService } from './quotes.service';
import { QuoteApiService } from './services/quote-api.service';
import { QuotesCoreModule } from './quotes-core.module';
import { IdentityModule } from '../identity/identity.module';
import { EventsModule } from '../events/events.module';
import { CommonModule } from '../common/common.module';
import { Bitrix24Module } from '../bitrix24/bitrix24.module';
import { AttributionModule } from '../attribution/attribution.module';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [
    QuotesCoreModule,
    forwardRef(() => IdentityModule),
    forwardRef(() => EventsModule),
    CommonModule,
    Bitrix24Module,
    AttributionModule,
    PaymentsModule,
  ],
  controllers: [QuotesController],
  providers: [QuotesService, QuoteApiService],
  exports: [QuotesService, QuoteApiService, QuotesCoreModule],
})
export class QuotesModule {}
