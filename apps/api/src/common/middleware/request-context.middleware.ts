import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { RequestContext } from '@/common/context/request-context';

/**
 * Assigns/propagates RequestId, CorrelationId and TraceId for every inbound
 * request. Correlation/trace ids are honored from upstream callers (so a
 * request chain across services keeps one correlationId end-to-end) and
 * generated when absent. Echoed back as response headers for client-side
 * log correlation.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const requestId = randomUUID();
    const correlationId = (req.headers['x-correlation-id'] as string) || requestId;
    const traceId = (req.headers['x-trace-id'] as string) || randomUUID();

    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Correlation-Id', correlationId);

    RequestContext.run({ requestId, correlationId, traceId }, () => next());
  }
}
