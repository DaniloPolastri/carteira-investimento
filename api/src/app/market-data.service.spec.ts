import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { MarketDataService } from './market-data.service';

describe('MarketDataService', () => {
  let service: MarketDataService;

  beforeEach(() => {
    service = new MarketDataService();
  });

  it('normalizes brapi quote responses', () => {
    expect(
      service.normalizeQuotes({
        results: [
          {
            symbol: 'petr4',
            data: {
              shortName: 'PETROBRAS PN',
              currency: 'BRL',
              regularMarketPrice: 38.5,
              regularMarketTime: '2026-06-14T17:08:00.000Z',
            },
          },
        ],
      }),
    ).toEqual([
      {
        symbol: 'PETR4',
        shortName: 'PETROBRAS PN',
        currency: 'BRL',
        price: 38.5,
        regularMarketTime: '2026-06-14T17:08:00.000Z',
        source: 'brapi',
      },
    ]);
  });

  it('rejects invalid quote payloads', () => {
    expect(() =>
      service.normalizeQuotes({
        results: [{ symbol: 'PETR4', data: {} }],
      }),
    ).toThrow(BadGatewayException);
  });

  it('rejects invalid ticker symbols before provider calls', async () => {
    await expect(service.getQuotes('abc')).rejects.toThrow(BadRequestException);
  });
});
