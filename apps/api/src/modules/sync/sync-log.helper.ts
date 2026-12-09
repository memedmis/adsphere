export function buildSyncLogStart(
  connectedAccountId: string,
  organizationId: string,
  provider: string,
) {
  return {
    connectedAccountId,
    organizationId,
    provider,
    status: 'running',
    startedAt: new Date(),
  };
}

export function buildOrgSyncLogStart(organizationId: string, provider: string) {
  return {
    organizationId,
    provider,
    status: 'running',
    startedAt: new Date(),
  };
}

export function buildOrgSyncLogComplete(recordsProcessed: number, startedAt: Date) {
  const completedAt = new Date();
  return {
    status: 'completed',
    recordsProcessed,
    completedAt,
    durationMs: completedAt.getTime() - startedAt.getTime(),
  };
}

export function buildOrgSyncLogError(message: string, startedAt: Date) {
  const completedAt = new Date();
  return {
    status: 'error',
    errorMessage: message,
    completedAt,
    durationMs: completedAt.getTime() - startedAt.getTime(),
  };
}

export function buildSyncLogComplete(recordsProcessed: number, startedAt: Date) {
  const completedAt = new Date();
  return {
    status: 'completed',
    recordsProcessed,
    completedAt,
    durationMs: completedAt.getTime() - startedAt.getTime(),
  };
}

export function buildSyncLogError(message: string, startedAt: Date) {
  const completedAt = new Date();
  return {
    status: 'error',
    errorMessage: message,
    completedAt,
    durationMs: completedAt.getTime() - startedAt.getTime(),
  };
}
