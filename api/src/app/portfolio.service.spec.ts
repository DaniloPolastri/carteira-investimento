import { BadRequestException } from '@nestjs/common';
import { PortfolioService } from './portfolio.service';

describe('PortfolioService', () => {
  it('calculates contribution rebalancing from saved allocation and positions', async () => {
    const service = new PortfolioService(
      {
        getAllocations: () => [
          { symbol: 'PETR4', targetPercent: 50 },
          { symbol: 'VALE3', targetPercent: 50 },
        ],
        getPositionCostBasis: () => [
          { symbol: 'PETR4', quantity: 20, total_invested: 800 },
          { symbol: 'VALE3', quantity: 2, total_invested: 200 },
        ],
        buildPositions: () => [
          {
            symbol: 'PETR4',
            quantity: 20,
            averagePrice: 40,
            totalInvested: 800,
            currentPrice: 40,
            currentValue: 800,
            profitLoss: 0,
            profitLossPercent: 0,
            targetPercent: 50,
          },
          {
            symbol: 'VALE3',
            quantity: 2,
            averagePrice: 100,
            totalInvested: 200,
            currentPrice: 50,
            currentValue: 100,
            profitLoss: -100,
            profitLossPercent: -50,
            targetPercent: 50,
          },
        ],
      } as never,
      {
        getQuotes: async () => [
          { symbol: 'PETR4', currency: 'BRL', price: 40, source: 'brapi' },
          { symbol: 'VALE3', currency: 'BRL', price: 50, source: 'brapi' },
        ],
      } as never,
    );

    const result = await service.rebalanceContribution({
      contributionAmount: 500,
    });

    expect(result.items.find((item) => item.symbol === 'PETR4')?.quantityToBuy).toBe(0);
    expect(result.items.find((item) => item.symbol === 'VALE3')?.quantityToBuy).toBe(10);
  });

  it('rejects rebalancing without saved allocation', async () => {
    const service = new PortfolioService(
      {
        getAllocations: () => [],
      } as never,
      {} as never,
    );

    await expect(
      service.rebalanceContribution({ contributionAmount: 500 }),
    ).rejects.toThrow(BadRequestException);
  });
});
