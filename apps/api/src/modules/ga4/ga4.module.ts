import { Module } from '@nestjs/common';
import { Ga4Controller } from './ga4.controller';
import { Ga4Service } from './ga4.service';
import { Ga4ApiService } from './services/ga4-api.service';
import { ConnectedAccountModule } from '../integrations/connected-account.module';
import { CommonModule } from '../common/common.module';
import { AuthModule } from '../auth/auth.module';
import { GoogleInfrastructureModule } from '@/infrastructure/google/google.module';

@Module({
  imports: [ConnectedAccountModule, CommonModule, AuthModule, GoogleInfrastructureModule],
  controllers: [Ga4Controller],
  providers: [Ga4Service, Ga4ApiService],
  exports: [Ga4Service],
})
export class Ga4Module {}
