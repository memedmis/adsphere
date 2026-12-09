import { Module } from '@nestjs/common';
import { SyncCheckpointRepository } from './repositories/sync-checkpoint.repository';

@Module({
  providers: [SyncCheckpointRepository],
  exports: [SyncCheckpointRepository],
})
export class SyncCheckpointModule {}
