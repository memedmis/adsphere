import { Module, forwardRef } from '@nestjs/common';
import { PersonRepository } from './repositories/person.repository';
import { IdentityLinkRepository } from './repositories/identity-link.repository';
import { LeadMatchingService } from './services/lead-matching.service';
import { CanonicalPersonService } from './services/canonical-person.service';
import { VisitorSessionService } from './services/visitor-session.service';
import { IdentityConsentService } from './services/consent.service';
import { FeatureStoreService } from './services/feature-store.service';
import { IdentityController } from './identity.controller';
import { CommonModule } from '../common/common.module';
import { SmartMatchingModule } from '../smart-matching/smart-matching.module';

@Module({
  imports: [CommonModule, forwardRef(() => SmartMatchingModule)],
  controllers: [IdentityController],
  providers: [PersonRepository, IdentityLinkRepository, LeadMatchingService, CanonicalPersonService, VisitorSessionService, IdentityConsentService, FeatureStoreService],
  exports: [PersonRepository, IdentityLinkRepository, LeadMatchingService, CanonicalPersonService, VisitorSessionService, IdentityConsentService, FeatureStoreService],
})
export class IdentityModule {}
