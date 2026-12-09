import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
  Injectable,
} from '@nestjs/common';
import { Response } from 'express';
import { ErrorSeverity, ErrorStatus } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';

@Injectable()
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(private readonly prisma: PrismaService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: unknown = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const resp = exceptionResponse as Record<string, unknown>;
        const rawMessage = resp.message;
        if (Array.isArray(rawMessage)) {
          message = rawMessage.join(', ');
        } else if (typeof rawMessage === 'string') {
          message = rawMessage;
        }
        errors = resp.errors;
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
      message = process.env.NODE_ENV === 'production' ? 'Internal server error' : exception.message;
    } else if (typeof exception === 'object' && exception !== null) {
      const record = exception as { errors?: unknown[]; message?: string };
      if (record.errors?.length) {
        status = HttpStatus.BAD_REQUEST;
        try {
          message = `Google Ads API hatası: ${JSON.stringify({ errors: record.errors })}`;
        } catch {
          message = record.message || 'Google Ads API hatası';
        }
        errors = record.errors;
        this.logger.warn(message);
      } else if (record.message) {
        message = record.message;
      }
    }

    const severity =
      status >= 500 ? ErrorSeverity.HIGH : status >= 400 ? ErrorSeverity.MEDIUM : ErrorSeverity.LOW;

    void this.prisma.errorLog
      .create({
        data: {
          route: request.url?.split('?')[0],
          method: request.method,
          userId: request.user?.id,
          message,
          stackTrace: exception instanceof Error ? exception.stack : undefined,
          severity,
          status: ErrorStatus.OPEN,
          request: {
            body: request.body,
            query: request.query,
            params: request.params,
          } as object,
          response: { statusCode: status, message, errors } as object,
        },
      })
      .catch(() => undefined);

    response.status(status).json({
      success: false,
      error: message,
      errors,
      statusCode: status,
      timestamp: new Date().toISOString(),
    });
  }
}
