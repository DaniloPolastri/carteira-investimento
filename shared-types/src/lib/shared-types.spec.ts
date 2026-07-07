import {
  calculateRebalanceContributionPlan,
  calculateContributionPlan,
  validateContributionPlan,
} from './shared-types';

describe('portfolio planning', () => {
  it('calculates whole shares to buy and minimizes cash remainder', () => {
    const result = calculateContributionPlan(
      {
        contributionAmount: 1000,
        items: [
          { symbol: 'petr4', targetPercent: 60 },
          { symbol: 'VALE3', targetPercent: 40 },
        ],
      },
      [
        {
          symbol: 'PETR4',
          currency: 'BRL',
          price: 38.5,
          source: 'brapi',
        },
        {
          symbol: 'VALE3',
          currency: 'BRL',
          price: 62.1,
          source: 'brapi',
        },
      ],
    );

    expect(result.items).toEqual([
      {
        symbol: 'PETR4',
        targetPercent: 60,
        price: 38.5,
        targetAmount: 600,
        quantityToBuy: 16,
        estimatedSpent: 616,
        cashRemainder: -16,
      },
      {
        symbol: 'VALE3',
        targetPercent: 40,
        price: 62.1,
        targetAmount: 400,
        quantityToBuy: 6,
        estimatedSpent: 372.6,
        cashRemainder: 27.4,
      },
    ]);
    expect(result.totalEstimatedSpent).toBe(988.6);
    expect(result.totalUnallocatedCash).toBe(11.4);
  });

  it('never spends more than the contribution while minimizing cash', () => {
    const result = calculateContributionPlan(
      {
        contributionAmount: 1000,
        items: [
          { symbol: 'VALE3', targetPercent: 50 },
          { symbol: 'PETR4', targetPercent: 50 },
        ],
      },
      [
        { symbol: 'VALE3', currency: 'BRL', price: 77.79, source: 'brapi' },
        { symbol: 'PETR4', currency: 'BRL', price: 37.77, source: 'brapi' },
      ],
    );

    expect(result.totalEstimatedSpent).toBeLessThanOrEqual(1000);
    expect(result.totalUnallocatedCash).toBeLessThan(37.77);
  });

  it('validates contribution and allocation inputs', () => {
    const validation = validateContributionPlan({
      contributionAmount: 0,
      items: [{ symbol: 'PETR4', targetPercent: 90 }],
    });

    expect(validation.valid).toBe(false);
    expect(validation.errors).toEqual([
      'Contribution amount must be greater than zero.',
      'Portfolio allocation must total 100%.',
    ]);
  });

  it('prioritizes underweight assets for future contributions', () => {
    const result = calculateRebalanceContributionPlan({
      contributionAmount: 500,
      allocations: [
        { symbol: 'PETR4', targetPercent: 50 },
        { symbol: 'VALE3', targetPercent: 50 },
      ],
      positions: [
        { symbol: 'PETR4', quantity: 20, currentValue: 800 },
        { symbol: 'VALE3', quantity: 2, currentValue: 200 },
      ],
      quotes: [
        { symbol: 'PETR4', currency: 'BRL', price: 40, source: 'brapi' },
        { symbol: 'VALE3', currency: 'BRL', price: 50, source: 'brapi' },
      ],
    });

    expect(result.currentPortfolioValue).toBe(1000);
    expect(result.projectedPortfolioValue).toBe(1500);
    expect(result.items.find((item) => item.symbol === 'PETR4')?.quantityToBuy).toBe(0);
    expect(result.items.find((item) => item.symbol === 'VALE3')?.quantityToBuy).toBe(10);
    expect(result.totalUnallocatedCash).toBe(0);
  });

  it('uses remaining cash only when it can keep allocation drift low', () => {
    const result = calculateRebalanceContributionPlan({
      contributionAmount: 1000,
      allocations: [
        { symbol: 'PETR4', targetPercent: 60 },
        { symbol: 'VALE3', targetPercent: 40 },
      ],
      positions: [],
      quotes: [
        { symbol: 'PETR4', currency: 'BRL', price: 38.5, source: 'brapi' },
        { symbol: 'VALE3', currency: 'BRL', price: 62.1, source: 'brapi' },
      ],
    });

    expect(result.totalEstimatedSpent).toBe(988.6);
    expect(result.totalUnallocatedCash).toBe(11.4);
  });
});
