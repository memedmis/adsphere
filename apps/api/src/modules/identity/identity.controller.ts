import { Body, Controller, Param, Post } from '@nestjs/common';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { CanonicalPersonService } from './services/canonical-person.service';
import { IdentityConsentService } from './services/consent.service';

@Controller('identity')
export class IdentityController {
  constructor(
    private readonly organizationAccess: OrganizationAccessService,
    private readonly canonicalPersonService: CanonicalPersonService,
    private readonly consentService: IdentityConsentService,
  ) {}

  @Post('backfill-attribution/:organizationId')
  backfillAttribution(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.organizationAccess.verifyAccess(organizationId, user.id).then(() =>
      this.canonicalPersonService.backfillOrganization(organizationId),
    );
  }

  @Post('consents/:organizationId')
  async recordConsent(
    @Param('organizationId') organizationId: string,
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: RequestUser,
  ) {
    await this.organizationAccess.verifyAccess(organizationId, user.id);
    return this.consentService.record(organizationId, {
      personId: typeof body.personId === 'string' ? body.personId : undefined,
      visitorId: typeof body.visitorId === 'string' ? body.visitorId : undefined,
      analyticsStorage: typeof body.analyticsStorage === 'boolean' ? body.analyticsStorage : undefined,
      adStorage: typeof body.adStorage === 'boolean' ? body.adStorage : undefined,
      adUserData: typeof body.adUserData === 'boolean' ? body.adUserData : undefined,
      adPersonalization: typeof body.adPersonalization === 'boolean' ? body.adPersonalization : undefined,
      consentVersion: typeof body.consentVersion === 'string' ? body.consentVersion : 'v2',
      legalBasis: typeof body.legalBasis === 'string' ? body.legalBasis : undefined,
      region: typeof body.region === 'string' ? body.region : undefined,
      source: typeof body.source === 'string' ? body.source : undefined,
    });
  }
}
