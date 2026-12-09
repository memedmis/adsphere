import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { OfflineConversionStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { isRedisEnabled } from '@/infrastructure/redis/redis.config';
import { OFFLINE_CONVERSION_JOB, OFFLINE_CONVERSION_QUEUE } from './offline-conversions.constants';
import { OfflineConversionDeliveryService } from './offline-conversion-delivery.service';

@Injectable()
export class OfflineConversionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: OfflineConversionDeliveryService,
    @Optional() @InjectQueue(OFFLINE_CONVERSION_QUEUE) private readonly deliveryQueue?: Queue,
  ) {}

  async queue(input: {
    organizationId: string;
    personId?: string;
    quoteId?: string;
    paymentId?: string;
    conversionType: string;
    conversionTime: Date;
    conversionValue?: number;
    currency?: string;
    gclid?: string;
    enhancedData?: Record<string, unknown>;
    idempotencyKey: string;
  }) {
    const consent = input.personId
      ? await this.prisma.consent.findFirst({
          where: { organizationId: input.organizationId, personId: input.personId, revokedAt: null },
          orderBy: { consentTime: 'desc' },
        })
      : null;
    const enhancedAllowed = !input.enhancedData || Boolean(consent?.adUserData);
    const status = enhancedAllowed
      ? OfflineConversionStatus.PENDING
      : OfflineConversionStatus.BLOCKED_BY_CONSENT;

    const existing = await this.prisma.offlineConversion.findUnique({
      where: {
        organizationId_idempotencyKey: {
          organizationId: input.organizationId,
          idempotencyKey: input.idempotencyKey,
        },
      },
    });
    const conversion =
      existing ??
      (await this.prisma.offlineConversion.create({
        data: {
          ...input,
          status,
          enhancedData: enhancedAllowed ? (input.enhancedData as Prisma.InputJsonValue) : undefined,
        },
      }));

    if (!existing && status === OfflineConversionStatus.PENDING) {
      await this.enqueueDelivery(input.organizationId, conversion.id);
    }

    return conversion;
  }

  async retry(organizationId: string, id: string) {
    const conversion = await this.prisma.offlineConversion.findFirst({ where: { id, organizationId } });
    if (!conversion) throw new NotFoundException('Offline conversion bulunamadı');
    if (conversion.status === OfflineConversionStatus.BLOCKED_BY_CONSENT) {
      return conversion;
    }
    const updated = await this.prisma.offlineConversion.update({
      where: { id },
      data: { status: OfflineConversionStatus.RETRYING, errorMessage: null, nextRetryAt: null },
    });
    await this.enqueueDelivery(organizationId, id);
    return updated;
  }

  async health(organizationId: string) {
    const grouped = await this.prisma.offlineConversion.groupBy({
      by: ['status'],
      where: { organizationId },
      _count: { _all: true },
    });
    return {
      statuses: grouped.map((row) => ({ status: row.status, count: row._count._all })),
      retryable: grouped
        .filter((row) => row.status === OfflineConversionStatus.FAILED || row.status === OfflineConversionStatus.RETRYING)
        .reduce((sum, row) => sum + row._count._all, 0),
      deadLetter: grouped.find((row) => row.status === OfflineConversionStatus.DEAD_LETTER)?._count._all ?? 0,
      workerMode: isRedisEnabled() ? 'queue' : 'inline',
    };
  }

  async listDeadLetter(organizationId: string) {
    return this.prisma.offlineConversion.findMany({
      where: { organizationId, status: OfflineConversionStatus.DEAD_LETTER },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: { deliveries: { orderBy: { createdAt: 'desc' }, take: 5 } },
    });
  }

  async requeueDeadLetter(organizationId: string, id: string) {
    const conversion = await this.prisma.offlineConversion.findFirst({
      where: { id, organizationId, status: OfflineConversionStatus.DEAD_LETTER },
    });
    if (!conversion) throw new NotFoundException('DLQ kaydı bulunamadı');
    const updated = await this.prisma.offlineConversion.update({
      where: { id },
      data: { status: OfflineConversionStatus.RETRYING, attempts: 0, errorMessage: null, nextRetryAt: null },
    });
    await this.enqueueDelivery(organizationId, id);
    return updated;
  }

  /** Sweeps RETRYING rows whose nextRetryAt has elapsed — used both by the cron sweep and as
   * a safety net when Redis/BullMQ is unavailable (dev, minimal deployments). */
  async sweepDueRetries(organizationId?: string) {
    const due = await this.prisma.offlineConversion.findMany({
      where: {
        status: OfflineConversionStatus.RETRYING,
        nextRetryAt: { lte: new Date() },
        ...(organizationId ? { organizationId } : {}),
      },
      take: 200,
    });
    for (const item of due) {
      await this.enqueueDelivery(item.organizationId, item.id);
    }
    return { swept: due.length };
  }

  private async enqueueDelivery(organizationId: string, conversionId: string) {
    if (this.deliveryQueue) {
      await this.deliveryQueue.add(
        OFFLINE_CONVERSION_JOB.DELIVER,
        { organizationId, conversionId },
        { jobId: `${conversionId}:attempt:1`, removeOnComplete: true, removeOnFail: false },
      );
      return;
    }
    // No queue infrastructure available (Redis disabled) — process inline so the
    // feature still works end-to-end in dev/minimal deployments.
    await this.delivery.attemptDelivery(organizationId, conversionId);
  }
}
