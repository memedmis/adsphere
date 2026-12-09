import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { OrganizationAccessService } from '@/modules/common/organization-access.service';
import { IntelligenceContextService } from '@/modules/revenue/services/intelligence-context.service';
import { getAnalystPrompt, isAnalystRole, type AnalystRole } from './analyst-roles/analyst-roles.prompt';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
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

  private ensureClient(): OpenAI {
    if (!this.client) {
      throw new BadRequestException('OPENAI_API_KEY is not configured');
    }
    return this.client;
  }

  async analyzeOrganization(organizationId: string, userId: string, connectedAccountId?: string) {
    void connectedAccountId;
    return this.analyzeWithRole(organizationId, userId, 'marketing');
  }

  async analyzeRevenueJourney(organizationId: string, userId: string) {
    return this.analyzeWithRole(organizationId, userId, 'revenue');
  }

  async analyzeWithRole(organizationId: string, userId: string, role: AnalystRole) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    const client = this.ensureClient();

    const context = await this.intelligenceContext.buildFullContext(organizationId, userId, 30);
    const hasData = this.intelligenceContext.hasAnyData(context);
    const systemPrompt = getAnalystPrompt(role);

    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Veri mevcut: ${hasData}\nAnaliz rolü: ${role}\nVeri:\n${JSON.stringify(context, null, 2)}`,
        },
      ],
      temperature: 0.3,
    });

    const content = completion.choices[0]?.message?.content || 'Analiz üretilemedi.';
    const titles: Record<AnalystRole, string> = {
      marketing: 'Pazarlama Analizi',
      revenue: 'Gelir & Yolculuk Analizi',
      ops: 'Operasyon Analizi',
    };

    return this.prisma.aiInsight.create({
      data: {
        organizationId,
        title: titles[role],
        content,
        insightType: `analyst_${role}`,
      },
    });
  }

  async listInsights(organizationId: string, userId: string) {
    await this.organizationAccess.verifyAccess(organizationId, userId);
    return this.prisma.aiInsight.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async runMorningReports() {
    if (!this.client) {
      this.logger.warn('Skipping morning AI reports — OPENAI_API_KEY not configured');
      return { processed: 0 };
    }

    const organizations = await this.prisma.organization.findMany({
      where: {
        connectedAccounts: { some: { status: 'ACTIVE' } },
      },
      select: { id: true },
    });

    let processed = 0;
    for (const org of organizations) {
      try {
        await this.analyzeWithRole(org.id, 'system', 'marketing');
        processed += 1;
      } catch (error) {
        this.logger.error(
          `Morning report failed for org ${org.id}`,
          error instanceof Error ? error.message : error,
        );
      }
    }

    this.logger.log(`Morning AI reports completed: ${processed}/${organizations.length}`);
    return { processed, total: organizations.length };
  }

  parseAnalystRole(role?: string): AnalystRole {
    if (role && isAnalystRole(role)) return role;
    return 'revenue';
  }
}
