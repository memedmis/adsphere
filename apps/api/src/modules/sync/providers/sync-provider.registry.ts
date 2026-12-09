import { Injectable } from '@nestjs/common';
import { ConnectedAccount, IntegrationProvider } from '@prisma/client';
import { IntegrationSyncPlugin } from './sync-provider.interface';

@Injectable()
export class SyncProviderRegistry {
  private readonly plugins = new Map<IntegrationProvider, IntegrationSyncPlugin>();

  constructor(plugins: IntegrationSyncPlugin[]) {
    for (const plugin of plugins) {
      this.plugins.set(plugin.provider, plugin);
    }
  }

  resolve(account: ConnectedAccount): IntegrationSyncPlugin | null {
    return this.plugins.get(account.provider) ?? null;
  }

  supports(account: ConnectedAccount): boolean {
    const plugin = this.resolve(account);
    return Boolean(plugin?.supports(account));
  }

  list(): IntegrationSyncPlugin[] {
    return [...this.plugins.values()];
  }
}
