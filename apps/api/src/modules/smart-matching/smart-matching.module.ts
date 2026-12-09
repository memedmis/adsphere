import { Module, forwardRef } from '@nestjs/common';
import { IdentityModule } from '@/modules/identity/identity.module';
import { EventsModule } from '@/modules/events/events.module';
import { JourneyModule } from '@/modules/journey/journey.module';
import { CommonModule } from '@/modules/common/common.module';
import { SmartMatchingController } from './smart-matching.controller';
import { SmartMatchingService } from './services/smart-matching.service';
import { MatchingCenterService } from './services/matching-center.service';
import { WhatsAppMatchingService } from './services/whatsapp-matching.service';
import { MatchDecisionRepository } from './repositories/match-decision.repository';
import { WhatsAppConversationRepository } from './repositories/whatsapp-conversation.repository';

@Module({
  imports: [
    CommonModule,
    forwardRef(() => IdentityModule),
    forwardRef(() => EventsModule),
    forwardRef(() => JourneyModule),
  ],
  controllers: [SmartMatchingController],
  providers: [
    SmartMatchingService,
    MatchingCenterService,
    WhatsAppMatchingService,
    MatchDecisionRepository,
    WhatsAppConversationRepository,
  ],
  exports: [SmartMatchingService, MatchDecisionRepository, WhatsAppConversationRepository],
})
export class SmartMatchingModule {}
