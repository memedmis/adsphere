import { BadRequestException, Injectable, Logger } from '@nestjs/common';

interface ClarityInsightMetric {
  metricName?: string;
  information?: Array<{
    totalSessionCount?: string;
    numOfRageClicks?: string;
    numOfDeadClicks?: string;
    numOfQuickBacks?: string;
  }>;
}

@Injectable()
export class ClarityApiService {
  private readonly logger = new Logger(ClarityApiService.name);
  private readonly baseUrl = 'https://www.clarity.ms/export-data/api/v1/project-live-insights';

  async fetchDailyMetrics(projectId: string, apiToken: string) {
    void projectId;

    const headers = {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    };

    const attempts = [3, 2, 1];
    let lastStatus = 0;
    let lastBody = '';

    for (const numOfDays of attempts) {
      const url = `${this.baseUrl}?numOfDays=${numOfDays}`;
      const response = await fetch(url, { method: 'GET', headers });

      if (response.ok) {
        return this.parseMetrics(await response.json());
      }

      lastStatus = response.status;
      lastBody = (await response.text()).trim();
      this.logger.warn(`Clarity GET numOfDays=${numOfDays} failed (${lastStatus}): ${lastBody.slice(0, 160)}`);

      if (response.status === 401 || response.status === 403 || response.status === 429) {
        break;
      }
    }

    this.logger.error(`Clarity API error (${lastStatus}): ${lastBody}`);

    if (lastStatus === 401 || lastStatus === 403) {
      throw new BadRequestException(
        'Clarity API token geçersiz veya yetkisiz. Clarity → Settings → Data Export\'tan yeni token oluşturun.',
      );
    }
    if (lastStatus === 429) {
      throw new BadRequestException(
        'Clarity günlük API limiti aşıldı (proje başına günde 10 istek). Yarın tekrar deneyin.',
      );
    }
    if (lastStatus === 400) {
      throw new BadRequestException(
        'Clarity istek parametreleri geçersiz. Token doğru projeden mi? (Settings → Data Export)',
      );
    }
    if (lastStatus === 404) {
      throw new BadRequestException(
        'Clarity API yanıt vermedi. Token süresi dolmuş olabilir — Clarity panelinden yeni token oluşturup .env dosyasını güncelleyin.',
      );
    }

    throw new BadRequestException(
      `Clarity API hatası (${lastStatus})${lastBody ? `: ${lastBody.slice(0, 200)}` : ''}`,
    );
  }

  private parseMetrics(payload: ClarityInsightMetric[]) {
    const today = new Date().toISOString().slice(0, 10);

    let sessions = 0;
    let deadClicks = 0;
    let rageClicks = 0;
    let quickBacks = 0;

    for (const metric of payload) {
      for (const info of metric.information || []) {
        sessions += parseInt(info.totalSessionCount || '0', 10);
        deadClicks += parseInt(info.numOfDeadClicks || '0', 10);
        rageClicks += parseInt(info.numOfRageClicks || '0', 10);
        quickBacks += parseInt(info.numOfQuickBacks || '0', 10);
      }
    }

    return [{ date: today, sessions, deadClicks, rageClicks, quickBacks }];
  }
}
