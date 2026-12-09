import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { OfflineConversionStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { CircuitBreaker, CircuitOpenError } from '@/common/resilience/circuit-breaker';
import { computeNextRetryAt, isRetryable } from '@/common/resilience/retry-policy.util';
import { MetricsService } from '@/common/observability/metrics.service';
import {
  OFFLINE_CONVERSION_PROVIDER,
  OfflineConversionProvider,
} from './providers/offline-conversion-provider.interface';
import { GoogleAdsOfflineConversionProvider } from './providers/google-ads-offline-conversion.provider';

export interface DeliveryOutcome {
  conversionId: string;
  status: OfflineConversionStatus;
  attempt: number;
  durationMs: number;
}

/**
 * Owns the offline conversion state machine:
 *
 *   PENDING/RETRYING -> PROCESSING -> UPLOADED
 *                                  -> RETRYING (attempt < 8, schedules nextRetryAt)
 *                                  -> DEAD_LETTER (attempt >= 8)
 *
 * Every attempt — success or failure — is appended to the (append-only)
 * `OfflineConversionDelivery` ledger. The `OfflineConversion` row itself is
 * mutable (it is a live work-item projection, not a historical record).
 */
@Injectable()
export class OfflineConversionDeliveryService {
  private readonly logger = new Logger(OfflineConversionDeliveryService.name);
  private readonly circuitBreaker = new CircuitBreaker({
    name: 'offline-conversion-provider',
    failureThreshold: 5,
    openDurationMs: 30_000,
    timeoutMs: 15_000,
  });

  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
    @Optional()
    @Inject(OFFLINE_CONVERSION_PROVIDER)
    private readonly provider: OfflineConversionProvider = new GoogleAdsOfflineConversionProvider(),
  ) {}

  /** Idempotent: safe to call more than once for the same conversion id (e.g. duplicate job delivery). */
  async attemptDelivery(organizationId: string, conversionId: string): Promise<DeliveryOutcome | null> {
    const conversion = await this.prisma.offlineConversion.findFirst({
      where: { id: conversionId, organizationId },
    });
    if (!conversion) return null;

    if (
      conversion.status === OfflineConversionStatus.UPLOADED ||
      conversion.status === OfflineConversionStatus.DEAD_LETTER ||
      conversion.status === OfflineConversionStatus.BLOCKED_BY_CONSENT
    ) {
      // Already terminal — re-delivery would violate idempotency, so this is a safe no-op.
      return { conversionId, status: conversion.status, attempt: conversion.attempts, durationMs: 0 };
    }

    const attempt = conversion.attempts + 1;
    await this.prisma.offlineConversion.update({
      where: { id: conversion.id },
      data: { status: OfflineConversionStatus.PROCESSING, attempts: attempt, lastAttemptAt: new Date() },
    });

    const startedAt = Date.now();
    const requestPayload = {
      conversionType: conversion.conversionType,
      conversionTime: conversion.conversionTime.toISOString(),
      conversionValue: conversion.conversionValue,
      currency: conversion.currency,
      gclid: conversion.gclid,
      enhancedData: (conversion.enhancedData as Record<string, unknown> | null) ?? null,
    } as unknown as Prisma.InputJsonValue;

    try {
      const result = await this.circuitBreaker.execute(() =>
        this.provider.upload({
          organizationId,
          conversionId: conversion.id,
          conversionType: conversion.conversionType,
          conversionTime: conversion.conversionTime,
          conversionValue: conversion.conversionValue,
          currency: conversion.currency,
          gclid: conversion.gclid,
          enhancedData: (conversion.enhancedData as Record<string, unknown> | null) ?? null,
        }),
      );
      const durationMs = Date.now() - startedAt;

      await this.prisma.offlineConversionDelivery.create({
        data: {
          organizationId,
          conversionId: conversion.id,
          provider: this.provider.name,
          providerConversionId: result.providerConversionId,
          providerRequestId: result.providerRequestId,
          requestPayload,
          responsePayload: result.responsePayload as Prisma.InputJsonValue,
          status: result.status,
          httpStatus: result.httpStatus,
          attempt,
          durationMs,
        },
      });

      this.metrics.incrementCounter('offline_conversion_delivery_attempts_total');
      this.metrics.observeHistogram('offline_conversion_delivery_duration_ms', durationMs);

      if (result.status === 'SUCCESS') {
        this.metrics.incrementCounter('offline_conversion_delivery_success_total');
        await this.prisma.offlineConversion.update({
          where: { id: conversion.id },
          data: {
            status: OfflineConversionStatus.UPLOADED,
            uploadedAt: new Date(),
            providerStatus: result.status,
            providerResponse: result.responsePayload as Prisma.InputJsonValue,
            deliveryDurationMs: durationMs,
            errorMessage: null,
            nextRetryAt: null,
          },
        });
        return { conversionId, status: OfflineConversionStatus.UPLOADED, attempt, durationMs };
      }

      return this.handleFailure(organizationId, conversion.id, attempt, durationMs, result.errorMessage ?? 'Provider reported failure');
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const message = error instanceof Error ? error.message : 'Unknown delivery error';
      const isCircuitOpen = error instanceof CircuitOpenError;

      await this.prisma.offlineConversionDelivery.create({
        data: {
          organizationId,
          conversionId: conversion.id,
          provider: this.provider.name,
          requestPayload,
          responsePayload: { error: message } as Prisma.InputJsonValue,
          status: isCircuitOpen ? 'CIRCUIT_OPEN' : 'ERROR',
          httpStatus: undefined,
          attempt,
          durationMs,
        },
      });

      return this.handleFailure(organizationId, conversion.id, attempt, durationMs, message);
    }
  }

  private async handleFailure(
    organizationId: string,
    conversionId: string,
    attempt: number,
    durationMs: number,
    errorMessage: string,
  ): Promise<DeliveryOutcome> {
    const retryable = isRetryable(attempt);
    const status = retryable ? OfflineConversionStatus.RETRYING : OfflineConversionStatus.DEAD_LETTER;

    await this.prisma.offlineConversion.update({
      where: { id: conversionId },
      data: {
        status,
        errorMessage,
        providerError: errorMessage,
        deliveryDurationMs: durationMs,
        nextRetryAt: retryable ? computeNextRetryAt(attempt) : null,
      },
    });

    if (!retryable) {
      this.metrics.incrementCounter('offline_conversion_dlq_total');
      this.logger.error(`Offline conversion ${conversionId} moved to DEAD_LETTER after ${attempt} attempts: ${errorMessage}`);
    } else {
      this.metrics.incrementCounter('offline_conversion_retry_total');
      this.logger.warn(`Offline conversion ${conversionId} attempt ${attempt} failed, retrying: ${errorMessage}`);
    }

    return { conversionId, status, attempt, durationMs };
  }
}
