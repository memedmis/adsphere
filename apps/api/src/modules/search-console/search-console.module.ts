import { Module } from '@nestjs/common';
import { SearchConsoleController } from './search-console.controller';
import { SearchConsoleService } from './search-console.service';
import { SearchConsoleApiService } from './services/search-console-api.service';
import { ConnectedAccountModule } from '../integrations/connected-account.module';
import { CommonModule } from '../common/common.module';
import { AuthModule } from '../auth/auth.module';
import { GoogleInfrastructureModule } from '@/infrastructure/google/google.module';

@Module({
  imports: [ConnectedAccountModule, CommonModule, AuthModule, GoogleInfrastructureModule],
  controllers: [SearchConsoleController],
  providers: [SearchConsoleService, SearchConsoleApiService],
  exports: [SearchConsoleService],
})
export class SearchConsoleModule {}
