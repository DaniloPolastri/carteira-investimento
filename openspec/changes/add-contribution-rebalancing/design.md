# Design

## Current State

The app currently has:

- `portfolio_allocations` in SQLite for saved target percentages.
- `purchases` in SQLite for confirmed buys.
- A position view showing quantity, average price, current value, and profit/loss.
- A contribution planner that minimizes leftover cash, but still starts from the new contribution only.

## Target Behavior

The next contribution calculation should be based on the complete projected portfolio:

```text
current positions + new contribution = projected portfolio
```

The planner should buy underweight assets first.

## Rebalancing Formula

For each asset:

```text
currentValue = currentQuantity * currentPrice
projectedPortfolioValue = currentPortfolioValue + contributionAmount
targetProjectedValue = projectedPortfolioValue * targetPercent / 100
deficit = targetProjectedValue - currentValue
```

Interpretation:

- `deficit > 0`: asset is underweight and eligible for buys.
- `deficit = 0`: asset is exactly on target.
- `deficit < 0`: asset is overweight and should not receive contribution unless there is no better use for remaining cash.

## Buy Allocation Algorithm

Initial pass:

1. Build a candidate list from all allocation assets.
2. For each asset with positive deficit, calculate `floor(deficit / currentPrice)`.
3. Buy those whole shares if the total fits in the contribution.
4. If total initial buys exceed contribution, allocate iteratively by largest deficit ratio until cash is exhausted.

Remainder pass:

1. While remaining cash can buy at least one share:
2. Simulate buying one share of each affordable asset.
3. Pick the buy that produces the lowest total allocation drift after the purchase.
4. Stop when no affordable asset exists.

Total allocation drift can be calculated as:

```text
sum(abs(projectedAssetPercent - targetPercent))
```

## Backend Contract

Add an endpoint:

```text
POST /api/portfolio/rebalance-contribution
```

Request:

```ts
type RebalanceContributionRequest = {
  contributionAmount: number;
};
```

Response:

```ts
type RebalanceContributionResult = {
  contributionAmount: number;
  currentPortfolioValue: number;
  projectedPortfolioValue: number;
  totalEstimatedSpent: number;
  totalUnallocatedCash: number;
  items: RebalancePurchasePlanItem[];
};

type RebalancePurchasePlanItem = {
  symbol: string;
  targetPercent: number;
  currentQuantity: number;
  currentPrice: number;
  currentValue: number;
  targetProjectedValue: number;
  deficit: number;
  quantityToBuy: number;
  estimatedSpent: number;
  projectedValue: number;
  projectedPercent: number;
};
```

The existing `POST /api/portfolio/purchases/from-plan` can continue recording suggested buys if the response item shape remains compatible or the backend maps rebalancing items into purchase records.

## Frontend Flow

Add a mode or action for "Rebalancear aporte":

```text
load saved allocation + positions
  |
enter contribution amount
  |
calculate rebalance
  |
show underweight/overweight context
  |
mark suggested buys as bought
```

The result table should show:

- ticker
- current value
- target value after contribution
- deficit
- quantity to buy
- estimated spent
- projected percent

## Edge Cases

- No saved allocation: ask user to define allocation first.
- No saved purchases: rebalance result should behave like the current contribution planner.
- Asset quote unavailable: show the failing ticker.
- Contribution smaller than every affordable underweight share: result may suggest zero shares and leave all cash unallocated.
- Overweight assets: quantity to buy should be zero during the initial deficit pass.
