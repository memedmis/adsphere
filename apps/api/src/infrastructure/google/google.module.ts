import { Global, Module } from '@nestjs/common';
import { GoogleOAuthClientService } from './google-oauth-client.service';
import { ConnectedAccountModule } from '@/modules/integrations/connected-account.module';

@Global()
@Module({
  imports: [ConnectedAccountModule],
  providers: [GoogleOAuthClientService],
  exports: [GoogleOAuthClientService],
})
export class GoogleInfrastructureModule {}
