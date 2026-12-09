import { Injectable, Logger } from '@nestjs/common';
import {
  OfflineConversionProvider,
  OfflineConversionUploadInput,
  OfflineConversionUploadResult,
} from './offline-conversion-provider.interface';

/**
 * Google Ads Offline Conversion (Enhanced Conversions for Leads) upload adapter.
 *
 * Integration seam: wire the real `google-ads-api` `UploadClickConversions` /
 * `UploadUserDataConversions` calls here once per-organization Google Ads
 * credentials + customer id resolution is available in this module. Until then,
 * running with `OFFLINE_CONVERSION_LIVE_MODE!=='true'` deterministically
 * simulates a provider response so the delivery worker, retry policy, DLQ and
 * ledger can be fully exercised end-to-end without live credentials.
 */
@Injectable()
export class GoogleAdsOfflineConversionProvider implements OfflineConversionProvider {
  readonly name = 'GOOGLE_ADS';
  private readonly logger = new Logger(GoogleAdsOfflineConversionProvider.name);

  async upload(input: OfflineConversionUploadInput): Promise<OfflineConversionUploadResult> {
    const liveMode = process.env.OFFLINE_CONVERSION_LIVE_MODE === 'true';

    if (!liveMode) {
      this.logger.debug(
        `Simulated offline conversion upload (conversionId=${input.conversionId}, gclid=${input.gclid ?? 'none'})`,
      );
      return {
        status: 'SUCCESS',
        httpStatus: 200,
        providerConversionId: `sim_${input.conversionId}`,
        providerRequestId: `sim-req_${Date.now()}`,
        responsePayload: { simulated: true, conversionAction: input.conversionType },
      };
    }

    // TODO(live-mode): resolve the organization's connected Google Ads customer id,
    // build a ClickConversion/UserIdentifier request from `input`, and call the
    // Google Ads API client. Left intentionally unimplemented — flip
    // OFFLINE_CONVERSION_LIVE_MODE only once that wiring exists.
    throw new Error(
      'OFFLINE_CONVERSION_LIVE_MODE=true but the live Google Ads upload client is not wired yet.',
    );
  }
}
