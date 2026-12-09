import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { IntelligenceContextService } from '@/modules/revenue/services/intelligence-context.service';

const CHAT_SYSTEM_PROMPT =
  'Sen AdSphere AI asistanısın. Yalnızca verilen JSON verisini kullanarak yanıt ver. Soru için veri yoksa veya boşsa, sistemde henüz veri olmadığını açıkça söyle ve entegrasyon/sync öner. Metrik, rakip veya dış kaynak uydurma. Kullanıcının dilinde yanıt ver.';

@Injectable()
export class AiChatService {
  private readonly client: OpenAI | null;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly organizationAccess: OrganizationAccessService,
    private readonly intelligenceContext: IntelligenceContextService,
  ) {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');
    this.client = apiKey ? new OpenAI({ apiKey }) : null;
  }

  async sendMessage(organizationId: string, userId: string, message: string) {
    if (!this.client) throw new BadRequestException('OPENAI_API_KEY is not configured');
    await this.organizationAccess.verifyAccess(organizationId, userId);

    await this.prisma.aiChatMessage.create({
      data: { organizationId, userId, role: 'user', content: message },
    });

    const history = await this.prisma.aiChatMessage.findMany({
      where: { organizationId, userId },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });

    const context = await this.intelligenceContext.buildFullContext(organizationId, userId, 30);
    const hasData = this.intelligenceContext.hasAnyData(context);
    const qualityNote = context.dataQuality
      ? `Veri kalitesi skoru: ${context.dataQuality.score}/100. Sorunlar: ${context.dataQuality.topIssues.join('; ') || 'yok'}`
      : '';

    const completion = await this.client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `${CHAT_SYSTEM_PROMPT}\nVeri mevcut: ${hasData}\n${qualityNote}\nKullanılabilir veri:\n${JSON.stringify(context, null, 2)}`,
        },
        ...history.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
      ],
      temperature: 0.2,
    });

    const reply = completion.choices[0]?.message?.content || 'Veri bulunamadı.';
    const saved = await this.prisma.aiChatMessage.create({
      data: { organizationId, userId, role: 'assistant', content: reply },
    });

    return saved;
  }

  async getHistory(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.aiChatMessage.findMany({
      where: { organizationId, userId },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });
  }
}
