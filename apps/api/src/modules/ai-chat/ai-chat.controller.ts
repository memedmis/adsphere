import { Controller, Get, Param, Post, Body } from '@nestjs/common';
import { IsString, MinLength } from 'class-validator';
import { AiChatService } from './ai-chat.service';
import { CurrentUser, RequestUser } from '@/common/decorators/current-user.decorator';

class ChatMessageDto {
  @IsString()
  @MinLength(1)
  message!: string;
}

@Controller('ai-chat')
export class AiChatController {
  constructor(private readonly aiChatService: AiChatService) {}

  @Post(':organizationId')
  sendMessage(
    @Param('organizationId') organizationId: string,
    @Body() dto: ChatMessageDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.aiChatService.sendMessage(organizationId, user.id, dto.message);
  }

  @Get(':organizationId/history')
  getHistory(@Param('organizationId') organizationId: string, @CurrentUser() user: RequestUser) {
    return this.aiChatService.getHistory(organizationId, user.id);
  }
}
