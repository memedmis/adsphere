import { ConnectedAccount, IntegrationProvider } from '@prisma/client';
import { SyncProviderRegistry } from './sync-provider.registry';
import { IntegrationSyncPlugin } from './sync-provider.interface';

function account(provider: IntegrationProvider, metadata?: Record<string, unknown>): ConnectedAccount {
  return {
    id: 'acc-1',
    organizationId: 'org-1',
    provider,
    status: 'ACTIVE',
    metadata: metadata ?? null,
  } as ConnectedAccount;
}

describe('SyncProviderRegistry', () => {
  const googleAdsPlugin: IntegrationSyncPlugin = {
    provider: IntegrationProvider.GOOGLE_ADS,
    supports: (connectedAccount) => {
      const metadata = connectedAccount.metadata as { type?: string } | null;
      return connectedAccount.provider === IntegrationProvider.GOOGLE_ADS && metadata?.type === 'ads_account';
    },
    sync: jest.fn(),
  };

  const ga4Plugin: IntegrationSyncPlugin = {
    provider: IntegrationProvider.GA4,
    supports: (connectedAccount) => connectedAccount.provider === IntegrationProvider.GA4,
    sync: jest.fn(),
  };

  it('resolves plugin by provider', () => {
    const registry = new SyncProviderRegistry([googleAdsPlugin, ga4Plugin]);

    expect(registry.resolve(account(IntegrationProvider.GA4))?.provider).toBe(IntegrationProvider.GA4);
    expect(registry.resolve(account(IntegrationProvider.GOOGLE_ADS))?.provider).toBe(
      IntegrationProvider.GOOGLE_ADS,
    );
    expect(registry.resolve(account(IntegrationProvider.META_ADS))).toBeNull();
  });

  it('supports only eligible google ads accounts', () => {
    const registry = new SyncProviderRegistry([googleAdsPlugin]);

    expect(registry.supports(account(IntegrationProvider.GOOGLE_ADS, { type: 'ads_account' }))).toBe(true);
    expect(registry.supports(account(IntegrationProvider.GOOGLE_ADS, { type: 'oauth_credentials' }))).toBe(
      false,
    );
  });

  it('lists registered plugins', () => {
    const registry = new SyncProviderRegistry([googleAdsPlugin, ga4Plugin]);
    expect(registry.list()).toHaveLength(2);
  });
});
