export interface OfflineConversionUploadInput {
  organizationId: string;
  conversionId: string;
  conversionType: string;
  conversionTime: Date;
  conversionValue: number | null;
  currency: string | null;
  gclid: string | null;
  enhancedData: Record<string, unknown> | null;
}

export interface OfflineConversionUploadResult {
  status: 'SUCCESS' | 'FAILURE';
  httpStatus: number;
  providerConversionId?: string;
  providerRequestId?: string;
  responsePayload: Record<string, unknown>;
  errorMessage?: string;
}

export const OFFLINE_CONVERSION_PROVIDER = Symbol('OFFLINE_CONVERSION_PROVIDER');

export interface OfflineConversionProvider {
  readonly name: string;
  upload(input: OfflineConversionUploadInput): Promise<OfflineConversionUploadResult>;
}
