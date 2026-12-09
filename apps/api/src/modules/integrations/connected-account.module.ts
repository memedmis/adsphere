import { Module } from '@nestjs/common';
import { ConnectedAccountRepository } from './repositories/connected-account.repository';

@Module({
  providers: [ConnectedAccountRepository],
  exports: [ConnectedAccountRepository],
})
export class ConnectedAccountModule {}
