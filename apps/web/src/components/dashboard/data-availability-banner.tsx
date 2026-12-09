'use client';

import Link from 'next/link';
import { AlertCircle, Info, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import type { DataBlockReason } from '@/lib/connection-status';
import { mapIntegrationError } from '@/lib/integration-error-messages';

const REASON_KEYS: Record<DataBlockReason, import('@/lib/i18n').TranslationKey> = {
  no_google_oauth: 'dataBannerNoGoogleOAuth',
  no_google_ads_account: 'dataBannerNoGoogleAds',
  sync_needed: 'dataBannerSyncNeeded',
  sync_failed: 'dataBannerSyncFailed',
  no_ga4_account: 'dataBannerNoGa4',
  no_data_yet: 'dataBannerNoDataYet',
};

export function DataAvailabilityBanner({
  reason,
  syncError,
  className,
  showTitle = true,
}: {
  reason: DataBlockReason | null;
  syncError?: string | null;
  className?: string;
  showTitle?: boolean;
}) {
  const { t } = useTranslation();

  if (!reason) return null;

  const isError = reason === 'sync_failed';
  const friendlySyncError = syncError
    ? t(mapIntegrationError(syncError).messageKey)
    : null;

  return (
    <div
      className={cn(
        'rounded-xl border p-4 sm:p-5',
        isError
          ? 'border-amber-200 bg-amber-50/80 dark:border-amber-900 dark:bg-amber-950/30'
          : 'border-primary/20 bg-primary/[0.04] dark:bg-primary/[0.06]',
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3 min-w-0">
          {isError ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-primary mt-0.5" />
          )}
          <div className="space-y-1 min-w-0">
            {showTitle && (
              <p className="font-semibold text-sm">{t('dataBannerTitle')}</p>
            )}
            <p className="text-sm text-muted-foreground">{t(REASON_KEYS[reason])}</p>
            {friendlySyncError && reason === 'sync_failed' && (
              <p className="text-xs text-muted-foreground/90">{friendlySyncError}</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link href="/dashboard/integrations">
            <Button variant="outline" size="sm">
              {t('dataBannerActionConnections')}
            </Button>
          </Link>
          {(reason === 'sync_needed' || reason === 'sync_failed') && (
            <Link href="/dashboard/integrations">
              <Button size="sm">
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                {t('dataBannerActionSync')}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
