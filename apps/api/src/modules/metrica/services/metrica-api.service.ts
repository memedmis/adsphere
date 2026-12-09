import { BadRequestException, Injectable, Logger } from '@nestjs/common';

export interface MetricaCounter {
  id: number;
  name: string;
  site: string;
  status: string;
}

export interface MetricaDailyRow {
  date: string;
  visits: number;
  users: number;
  pageviews: number;
  bounceRate: number;
  pageDepth: number;
  avgVisitDurationSeconds: number;
  goalReaches: number;
}

interface MetricaStatResponse {
  data?: Array<{
    dimensions?: Array<{ name?: string }>;
    metrics?: number[];
  }>;
  errors?: Array<{ message?: string; error_type?: string }>;
  total_rows?: number;
}

interface MetricaCountersResponse {
  counters?: Array<{
    id: number;
    name: string;
    site: string;
    status: string;
  }>;
  errors?: Array<{ message?: string }>;
}

@Injectable()
export class MetricaApiService {
  private readonly logger = new Logger(MetricaApiService.name);
  private readonly managementBase = 'https://api-metrica.yandex.net/management/v1';
  private readonly statBase = 'https://api-metrica.yandex.net/stat/v1/data';

  async listCounters(oauthToken: string): Promise<MetricaCounter[]> {
    const response = await fetch(`${this.managementBase}/counters`, {
      headers: this.authHeaders(oauthToken),
    });

    const payload = (await response.json()) as MetricaCountersResponse;

    if (!response.ok) {
      throw this.buildError(response.status, payload.errors?.[0]?.message);
    }

    return (payload.counters ?? []).map((counter) => ({
      id: counter.id,
      name: counter.name,
      site: counter.site,
      status: counter.status,
    }));
  }

  async verifyCounter(counterId: string, oauthToken: string): Promise<MetricaCounter> {
    const counters = await this.listCounters(oauthToken);
    const match = counters.find((c) => String(c.id) === counterId);
    if (!match) {
      throw new BadRequestException(
        `Yandex Metrica sayacı bulunamadı (ID: ${counterId}). Token doğru hesaba ait mi kontrol edin.`,
      );
    }
    return match;
  }

  async fetchDailyMetrics(
    counterId: string,
    oauthToken: string,
    options?: { days?: number; dateFrom?: string },
  ): Promise<MetricaDailyRow[]> {
    const params = new URLSearchParams({
      ids: counterId,
      metrics: [
        'ym:s:visits',
        'ym:s:users',
        'ym:s:pageviews',
        'ym:s:bounceRate',
        'ym:s:pageDepth',
        'ym:s:avgVisitDurationSeconds',
        'ym:s:goalReaches',
      ].join(','),
      dimensions: 'ym:s:date',
      date2: 'today',
      sort: 'ym:s:date',
      limit: '10000',
    });

    if (options?.dateFrom) {
      params.set('date1', options.dateFrom);
    } else {
      params.set('date1', `${options?.days ?? 30}daysAgo`);
    }

    const response = await fetch(`${this.statBase}?${params.toString()}`, {
      headers: this.authHeaders(oauthToken),
    });

    const payload = (await response.json()) as MetricaStatResponse;

    if (!response.ok) {
      throw this.buildError(response.status, payload.errors?.[0]?.message);
    }

    return (payload.data ?? []).map((row) => {
      const metrics = row.metrics ?? [];
      return {
        date: row.dimensions?.[0]?.name?.slice(0, 10) ?? '',
        visits: Math.round(metrics[0] ?? 0),
        users: Math.round(metrics[1] ?? 0),
        pageviews: Math.round(metrics[2] ?? 0),
        bounceRate: Number(metrics[3] ?? 0),
        pageDepth: Number(metrics[4] ?? 0),
        avgVisitDurationSeconds: Number(metrics[5] ?? 0),
        goalReaches: Math.round(metrics[6] ?? 0),
      };
    }).filter((row) => row.date);
  }

  private authHeaders(oauthToken: string) {
    return {
      Authorization: `OAuth ${oauthToken}`,
      Accept: 'application/json',
    };
  }

  private buildError(status: number, message?: string): BadRequestException {
    this.logger.error(`Yandex Metrica API error (${status}): ${message ?? 'unknown'}`);

    if (status === 401 || status === 403) {
      return new BadRequestException(
        'Yandex Metrica OAuth token geçersiz veya yetkisiz. OAuth uygulamasında metrika:read izni olduğundan emin olun.',
      );
    }
    if (status === 429) {
      return new BadRequestException('Yandex Metrica API limiti aşıldı. Bir süre sonra tekrar deneyin.');
    }

    return new BadRequestException(
      `Yandex Metrica API hatası (${status})${message ? `: ${message}` : ''}`,
    );
  }
}
