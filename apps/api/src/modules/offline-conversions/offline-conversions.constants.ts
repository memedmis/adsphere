export const OFFLINE_CONVERSION_QUEUE = 'offline-conversion-delivery';

export const OFFLINE_CONVERSION_JOB = {
  DELIVER: 'deliver',
} as const;

export interface OfflineConversionJobData {
  organizationId: string;
  conversionId: string;
}
