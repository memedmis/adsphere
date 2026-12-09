import { Module } from '@nestjs/common';
import { AiChatController } from './ai-chat.controller';
import { AiChatService } from './ai-chat.service';
import { CommonModule } from '../common/common.module';
import { RevenueModule } from '../revenue/revenue.module';

@Module({
  imports: [CommonModule, RevenueModule],
  controllers: [AiChatController],
  providers: [AiChatService],
})
export class AiChatModule {}
