import { Module } from '@nestjs/common';
import { QuoteRepository } from './repositories/quote.repository';

@Module({
  providers: [QuoteRepository],
  exports: [QuoteRepository],
})
export class QuotesCoreModule {}
