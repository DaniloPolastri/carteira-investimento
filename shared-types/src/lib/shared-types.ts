export type MarketDataSource = 'brapi';

export type MarketQuote = {
  symbol: string;
  shortName?: string;
  currency: 'BRL';
  price: number;
  regularMarketTime?: string;
  source: MarketDataSource;
};

export type PortfolioItem = {
  symbol: string;
  targetPercent: number;
};

export type SavedPortfolio = {
  items: PortfolioItem[];
};

export type ContributionPlanInput = {
  contributionAmount: number;
  items: PortfolioItem[];
};

export type AssetPurchasePlan = {
  symbol: string;
  targetPercent: number;
  price: number;
  targetAmount: number;
  quantityToBuy: number;
  estimatedSpent: number;
  cashRemainder: number;
};

export type ContributionPlanResult = {
  contributionAmount: number;
  totalEstimatedSpent: number;
  totalUnallocatedCash: number;
  items: AssetPurchasePlan[];
};

export type RecordedPurchase = {
  id: number;
  symbol: string;
  quantity: number;
  purchasePrice: number;
  totalSpent: number;
  purchasedAt: string;
};

export type PortfolioPosition = {
  symbol: string;
  quantity: number;
  averagePrice: number;
  totalInvested: number;
  currentPrice: number;
  currentValue: number;
  profitLoss: number;
  profitLossPercent: number;
  targetPercent?: number;
};

export type PortfolioState = {
  items: PortfolioItem[];
  positions: PortfolioPosition[];
};

export type RecordPurchasePlanRequest = {
  items: AssetPurchasePlan[];
};

export type RebalanceContributionRequest = {
  contributionAmount: number;
};

export type RebalancePurchasePlanItem = AssetPurchasePlan & {
  currentQuantity: number;
  currentValue: number;
  targetProjectedValue: number;
  deficit: number;
  projectedValue: number;
  projectedPercent: number;
};

export type RebalanceContributionResult = {
  contributionAmount: number;
  currentPortfolioValue: number;
  projectedPortfolioValue: number;
  totalEstimatedSpent: number;
  totalUnallocatedCash: number;
  items: RebalancePurchasePlanItem[];
};

export type PortfolioValidationResult = {
  valid: boolean;
  errors: string[];
};

export function validateContributionPlan(
  input: ContributionPlanInput,
): PortfolioValidationResult {
  const errors: string[] = [];

  if (!Number.isFinite(input.contributionAmount) || input.contributionAmount <= 0) {
    errors.push('Contribution amount must be greater than zero.');
  }

  if (input.items.length === 0) {
    errors.push('Add at least one asset to the portfolio.');
  }

  const seenSymbols = new Set<string>();
  for (const item of input.items) {
    if (!item.symbol.trim()) {
      errors.push('Every portfolio item must have a ticker.');
    }

    const symbol = normalizeTicker(item.symbol);
    if (seenSymbols.has(symbol)) {
      errors.push(`Ticker ${symbol} is duplicated.`);
    }
    seenSymbols.add(symbol);

    if (!Number.isFinite(item.targetPercent) || item.targetPercent <= 0) {
      errors.push(`Ticker ${symbol} must have a target percent greater than zero.`);
    }
  }

  const totalPercent = input.items.reduce(
    (total, item) => total + item.targetPercent,
    0,
  );

  if (Math.abs(totalPercent - 100) > 0.01) {
    errors.push('Portfolio allocation must total 100%.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function calculateContributionPlan(
  input: ContributionPlanInput,
  quotes: MarketQuote[],
): ContributionPlanResult {
  const validation = validateContributionPlan(input);
  if (!validation.valid) {
    throw new Error(validation.errors.join(' '));
  }

  const quotesBySymbol = new Map(
    quotes.map((quote) => [normalizeTicker(quote.symbol), quote]),
  );

  const items = input.items.map((item) => {
    const symbol = normalizeTicker(item.symbol);
    const quote = quotesBySymbol.get(symbol);

    if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) {
      throw new Error(`Ticker ${symbol} does not have an available price.`);
    }

    const targetAmount = roundCurrency(
      input.contributionAmount * (item.targetPercent / 100),
    );
    const quantityToBuy = Math.floor(targetAmount / quote.price);
    const estimatedSpent = roundCurrency(quantityToBuy * quote.price);
    const cashRemainder = roundCurrency(targetAmount - estimatedSpent);

    return {
      symbol,
      targetPercent: item.targetPercent,
      price: quote.price,
      targetAmount,
      quantityToBuy,
      estimatedSpent,
      cashRemainder,
    };
  });

  let remainingCash = roundCurrency(
    input.contributionAmount -
      items.reduce((total, item) => total + item.estimatedSpent, 0),
  );

  while (true) {
    const affordableItems = items.filter((item) => item.price <= remainingCash);
    if (affordableItems.length === 0) {
      break;
    }

    const nextItem = affordableItems
      .map((item) => ({
        item,
        score: allocationDriftAfterPurchase(items, item.symbol),
      }))
      .sort((a, b) => a.score - b.score || a.item.price - b.item.price)[0].item;

    nextItem.quantityToBuy += 1;
    nextItem.estimatedSpent = roundCurrency(
      nextItem.quantityToBuy * nextItem.price,
    );
    nextItem.cashRemainder = roundCurrency(
      nextItem.targetAmount - nextItem.estimatedSpent,
    );
    remainingCash = roundCurrency(remainingCash - nextItem.price);
  }

  const totalEstimatedSpent = roundCurrency(
    items.reduce((total, item) => total + item.estimatedSpent, 0),
  );

  return {
    contributionAmount: input.contributionAmount,
    totalEstimatedSpent,
    totalUnallocatedCash: roundCurrency(
      input.contributionAmount - totalEstimatedSpent,
    ),
    items,
  };
}

export function normalizeTicker(symbol: string): string {
  return symbol.trim().toUpperCase();
}

export function calculateRebalanceContributionPlan(input: {
  contributionAmount: number;
  allocations: PortfolioItem[];
  positions: Pick<PortfolioPosition, 'symbol' | 'quantity' | 'currentValue'>[];
  quotes: MarketQuote[];
}): RebalanceContributionResult {
  const validation = validateContributionPlan({
    contributionAmount: input.contributionAmount,
    items: input.allocations,
  });
  if (!validation.valid) {
    throw new Error(validation.errors.join(' '));
  }

  const quotesBySymbol = new Map(
    input.quotes.map((quote) => [normalizeTicker(quote.symbol), quote]),
  );
  const positionsBySymbol = new Map(
    input.positions.map((position) => [
      normalizeTicker(position.symbol),
      position,
    ]),
  );
  const currentPortfolioValue = roundCurrency(
    input.positions.reduce((total, position) => total + position.currentValue, 0),
  );
  const projectedPortfolioValue = roundCurrency(
    currentPortfolioValue + input.contributionAmount,
  );

  const items = input.allocations.map((allocation) => {
    const symbol = normalizeTicker(allocation.symbol);
    const quote = quotesBySymbol.get(symbol);
    const position = positionsBySymbol.get(symbol);

    if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) {
      throw new Error(`Ticker ${symbol} does not have an available price.`);
    }

    const currentQuantity = position?.quantity ?? 0;
    const currentValue = roundCurrency(position?.currentValue ?? 0);
    const targetProjectedValue = roundCurrency(
      projectedPortfolioValue * (allocation.targetPercent / 100),
    );
    const deficit = roundCurrency(targetProjectedValue - currentValue);
    const initialBudget = Math.max(deficit, 0);
    const quantityToBuy = Math.floor(initialBudget / quote.price);
    const estimatedSpent = roundCurrency(quantityToBuy * quote.price);
    const projectedValue = roundCurrency(currentValue + estimatedSpent);

    return {
      symbol,
      targetPercent: allocation.targetPercent,
      price: quote.price,
      targetAmount: targetProjectedValue,
      currentQuantity,
      currentValue,
      targetProjectedValue,
      deficit,
      quantityToBuy,
      estimatedSpent,
      cashRemainder: roundCurrency(initialBudget - estimatedSpent),
      projectedValue,
      projectedPercent:
        projectedPortfolioValue > 0
          ? roundCurrency((projectedValue / projectedPortfolioValue) * 100)
          : 0,
    };
  });

  reduceBuysToFitContribution(items, input.contributionAmount);
  minimizeRebalanceCash(items, input.contributionAmount, projectedPortfolioValue);
  refreshRebalanceItems(items, projectedPortfolioValue);

  const totalEstimatedSpent = roundCurrency(
    items.reduce((total, item) => total + item.estimatedSpent, 0),
  );

  return {
    contributionAmount: input.contributionAmount,
    currentPortfolioValue,
    projectedPortfolioValue,
    totalEstimatedSpent,
    totalUnallocatedCash: roundCurrency(
      input.contributionAmount - totalEstimatedSpent,
    ),
    items,
  };
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function allocationDriftAfterPurchase(
  items: AssetPurchasePlan[],
  symbolToBuy: string,
): number {
  const nextTotalSpent = items.reduce(
    (total, item) =>
      total +
      item.estimatedSpent +
      (item.symbol === symbolToBuy ? item.price : 0),
    0,
  );

  return items.reduce((drift, item) => {
    const nextSpent =
      item.estimatedSpent + (item.symbol === symbolToBuy ? item.price : 0);
    const nextPercent = nextTotalSpent > 0 ? (nextSpent / nextTotalSpent) * 100 : 0;

    return drift + Math.abs(nextPercent - item.targetPercent);
  }, 0);
}

function reduceBuysToFitContribution(
  items: RebalancePurchasePlanItem[],
  contributionAmount: number,
): void {
  while (
    items.reduce((total, item) => total + item.estimatedSpent, 0) >
    contributionAmount
  ) {
    const candidates = items.filter((item) => item.quantityToBuy > 0);
    if (candidates.length === 0) {
      break;
    }

    const itemToReduce = candidates.sort(
      (a, b) => a.deficit / a.price - b.deficit / b.price,
    )[0];

    itemToReduce.quantityToBuy -= 1;
    itemToReduce.estimatedSpent = roundCurrency(
      itemToReduce.quantityToBuy * itemToReduce.price,
    );
  }
}

function minimizeRebalanceCash(
  items: RebalancePurchasePlanItem[],
  contributionAmount: number,
  projectedPortfolioValue: number,
): void {
  let remainingCash = roundCurrency(
    contributionAmount -
      items.reduce((total, item) => total + item.estimatedSpent, 0),
  );

  while (true) {
    const affordableItems = items.filter((item) => item.price <= remainingCash);
    if (affordableItems.length === 0) {
      break;
    }

    const nextItem = affordableItems
      .map((item) => ({
        item,
        score: rebalanceDriftAfterPurchase(items, item.symbol, projectedPortfolioValue),
      }))
      .sort((a, b) => a.score - b.score || a.item.price - b.item.price)[0].item;

    nextItem.quantityToBuy += 1;
    nextItem.estimatedSpent = roundCurrency(
      nextItem.quantityToBuy * nextItem.price,
    );
    remainingCash = roundCurrency(remainingCash - nextItem.price);
  }
}

function refreshRebalanceItems(
  items: RebalancePurchasePlanItem[],
  projectedPortfolioValue: number,
): void {
  for (const item of items) {
    item.estimatedSpent = roundCurrency(item.quantityToBuy * item.price);
    item.projectedValue = roundCurrency(item.currentValue + item.estimatedSpent);
    item.projectedPercent =
      projectedPortfolioValue > 0
        ? roundCurrency((item.projectedValue / projectedPortfolioValue) * 100)
        : 0;
    item.cashRemainder = roundCurrency(
      Math.max(item.deficit, 0) - item.estimatedSpent,
    );
  }
}

function rebalanceDriftAfterPurchase(
  items: RebalancePurchasePlanItem[],
  symbolToBuy: string,
  projectedPortfolioValue: number,
): number {
  return items.reduce((drift, item) => {
    const nextValue =
      item.currentValue +
      item.estimatedSpent +
      (item.symbol === symbolToBuy ? item.price : 0);
    const nextPercent =
      projectedPortfolioValue > 0 ? (nextValue / projectedPortfolioValue) * 100 : 0;

    return drift + Math.abs(nextPercent - item.targetPercent);
  }, 0);
}
