import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { LogCategory } from '@prisma/client';
import { AppLogService } from '@/infrastructure/logging/app-log.service';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { RequestContext } from '@/common/context/request-context';
import { MetricsService } from '@/common/observability/metrics.service';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  constructor(
    private readonly appLogService: AppLogService,
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const now = Date.now();

    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse();
        const durationMs = Date.now() - now;
        this.metrics.observeHistogram('api_request_duration_ms', durationMs);
        const ctx = RequestContext.get();
        this.logger.log(
          `${method} ${url} ${response.statusCode} - ${durationMs}ms` +
            (ctx ? ` [requestId=${ctx.requestId} correlationId=${ctx.correlationId} traceId=${ctx.traceId}]` : ''),
        );

        void this.appLogService.write(LogCategory.API, 'info', `${method} ${url}`, {
          statusCode: response.statusCode,
          durationMs,
          requestId: ctx?.requestId,
          correlationId: ctx?.correlationId,
          traceId: ctx?.traceId,
        });

        void this.prisma.performanceMetric.create({
          data: {
            endpoint: url.split('?')[0],
            method,
            durationMs,
            memoryMb: process.memoryUsage().heapUsed / 1024 / 1024,
          },
        }).catch(() => undefined);
      }),
    );
  }
}
