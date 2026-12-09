import { Injectable } from '@nestjs/common';
import { IntegrationProvider } from '@prisma/client';
import { OrganizationSyncPlugin } from './sync-provider.interface';

@Injectable()
export class OrganizationSyncRegistry {
  private readonly plugins = new Map<IntegrationProvider, OrganizationSyncPlugin>();

  constructor(plugins: OrganizationSyncPlugin[]) {
    for (const plugin of plugins) {
      this.plugins.set(plugin.source, plugin);
    }
  }

  resolve(source: IntegrationProvider): OrganizationSyncPlugin | null {
    return this.plugins.get(source) ?? null;
  }

  list(): OrganizationSyncPlugin[] {
    return [...this.plugins.values()];
  }
}
