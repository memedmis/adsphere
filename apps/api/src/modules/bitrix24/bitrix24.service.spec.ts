import { Bitrix24Service } from './bitrix24.service';

describe('Bitrix24Service — won deal → payment inference', () => {
  const organizationAccess = {} as any;
  const leadMatching = {} as any;
  const identityLinkRepository = {} as any;

  function buildService(env: Record<string, string | undefined>) {
    const config = { get: (key: string) => env[key] } as any;
    return new Bitrix24Service(config, organizationAccess, leadMatching, identityLinkRepository);
  }

  function mockDealListOnce(deals: Array<Record<string, unknown>>) {
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ result: deals, next: undefined, total: deals.length }),
    });
  }

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a completed payment for a deal that reached the won stage', async () => {
    const service = buildService({ BITRIX24_WEBHOOK_URL: 'https://example.bitrix24.com/rest/1/token' });
    mockDealListOnce([
      {
        ID: '42',
        TITLE: 'Rhinoplasty',
        STAGE_SEMANTIC_ID: 'S',
        OPPORTUNITY: '1500',
        CURRENCY_ID: 'USD',
        CONTACT_ID: '7',
        DATE_CREATE: '2026-01-01T00:00:00Z',
        DATE_MODIFY: '2026-01-05T00:00:00Z',
        CLOSEDATE: '2026-01-05T00:00:00Z',
      },
    ]);

    const { quotes, payments } = await service.fetchDealsAsQuotesAndPayments();

    expect(quotes).toHaveLength(1);
    expect(quotes[0]).toMatchObject({
      externalQuoteId: 'bitrix-deal-42',
      status: 'approved',
      amount: 1500,
    });

    // Bitrix4 does not record a separate payment — a "won" deal implies the
    // full quoted amount was already collected, so it must surface as a
    // completed Payment linked back to the same quote.
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      externalPaymentId: 'bitrix-deal-payment-42',
      externalQuoteId: 'bitrix-deal-42',
      amount: 1500,
      currency: 'USD',
      status: 'completed',
      paymentMethod: 'bitrix_crm',
    });
  });

  it('does not create a payment for deals still in progress or lost', async () => {
    const service = buildService({ BITRIX24_WEBHOOK_URL: 'https://example.bitrix24.com/rest/1/token' });
    mockDealListOnce([
      { ID: '1', STAGE_SEMANTIC_ID: 'P', OPPORTUNITY: '500', CONTACT_ID: '9' },
      { ID: '2', STAGE_SEMANTIC_ID: 'F', OPPORTUNITY: '900', CONTACT_ID: '10' },
    ]);

    const { quotes, payments } = await service.fetchDealsAsQuotesAndPayments();

    expect(quotes).toHaveLength(2);
    expect(payments).toHaveLength(0);
  });

  it('does not create a zero-amount payment even for a won deal', async () => {
    const service = buildService({ BITRIX24_WEBHOOK_URL: 'https://example.bitrix24.com/rest/1/token' });
    mockDealListOnce([{ ID: '3', STAGE_SEMANTIC_ID: 'S', OPPORTUNITY: '0', CONTACT_ID: '11' }]);

    const { payments } = await service.fetchDealsAsQuotesAndPayments();

    expect(payments).toHaveLength(0);
  });

  it('returns nothing when Bitrix24 deal sync is disabled via config', async () => {
    const service = buildService({
      BITRIX24_WEBHOOK_URL: 'https://example.bitrix24.com/rest/1/token',
      BITRIX24_SYNC_DEALS: 'false',
    });
    (global as any).fetch = jest.fn();

    const { quotes, payments } = await service.fetchDealsAsQuotesAndPayments();

    expect(quotes).toHaveLength(0);
    expect(payments).toHaveLength(0);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('fetchDealsAsQuotes stays backward compatible and returns only quotes', async () => {
    const service = buildService({ BITRIX24_WEBHOOK_URL: 'https://example.bitrix24.com/rest/1/token' });
    mockDealListOnce([{ ID: '5', STAGE_SEMANTIC_ID: 'S', OPPORTUNITY: '200', CONTACT_ID: '12' }]);

    const quotes = await service.fetchDealsAsQuotes();

    expect(quotes).toHaveLength(1);
    expect(quotes[0].externalQuoteId).toBe('bitrix-deal-5');
  });
});
