import { Module } from '@nestjs/common';
import { ClarityController } from './clarity.controller';
import { ClarityService } from './clarity.service';
import { ClarityApiService } from './services/clarity-api.service';
import { ConnectedAccountModule } from '../integrations/connected-account.module';
import { CommonModule } from '../common/common.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ConnectedAccountModule, CommonModule, AuthModule],
  controllers: [ClarityController],
  providers: [ClarityService, ClarityApiService],
  exports: [ClarityService],
})
export class ClarityModule {}
