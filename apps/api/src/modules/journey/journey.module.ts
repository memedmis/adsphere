import { Module, forwardRef } from '@nestjs/common';
import { JourneyController } from './journey.controller';
import { JourneyService } from './journey.service';
import { IdentityModule } from '../identity/identity.module';
import { EventsModule } from '../events/events.module';
import { QuotesCoreModule } from '../quotes/quotes-core.module';
import { CommonModule } from '../common/common.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { DemoDataModule } from '@/infrastructure/demo/demo-data.module';

@Module({
  imports: [
    forwardRef(() => IdentityModule),
    forwardRef(() => EventsModule),
    QuotesCoreModule,
    CommonModule,
    OrganizationsModule,
    DemoDataModule,
  ],
  controllers: [JourneyController],
  providers: [JourneyService],
  exports: [JourneyService],
})
export class JourneyModule {}
