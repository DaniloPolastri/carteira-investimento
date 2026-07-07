# Design

## Context

The current Nx monorepo has:

- `frontend`: Angular application.
- `api`: NestJS/Node application.
- `shared-types`: shared TypeScript library exposed as `@carteira-investimento/shared-types`.

The frontend already depends on the API during local serve, and `/api` is proxied to `http://localhost:3000`.

## Architecture

```text
frontend
  |
  | /api/market/quotes?symbols=PETR4,VALE3
  v
api
  |
  | Authorization: Bearer BRAPI_API_TOKEN
  v
brapi.dev
```

Market data calls should go through the backend so the API token is never exposed in browser code.

## API Provider

Primary provider: brapi.dev.

Initial backend integration should use:

- Quote endpoint for current prices of one or more B3 symbols.
- Ticker endpoint for validating/searching available assets.

The backend should normalize provider responses into app-owned DTOs before returning them to the frontend.

Example normalized quote shape:

```ts
type MarketQuote = {
  symbol: string;
  shortName?: string;
  currency: 'BRL';
  price: number;
  regularMarketTime?: string;
  source: 'brapi';
};
```

## Portfolio Model

The first version can model a draft portfolio without persistence.

```ts
type PortfolioItem = {
  symbol: string;
  targetPercent: number;
};

type ContributionPlan = {
  contributionAmount: number;
  items: PortfolioItem[];
};
```

## Calculation Rules

For each asset:

1. `targetAmount = contributionAmount * (targetPercent / 100)`
2. `quantityToBuy = floor(targetAmount / currentPrice)`
3. `estimatedSpent = quantityToBuy * currentPrice`
4. `cashRemainder = targetAmount - estimatedSpent`

The total summary should include:

- total contribution
- total estimated spent
- total unallocated cash
- per-asset target amount
- per-asset suggested quantity
- per-asset estimated spent
- per-asset remainder

Because Brazilian stocks trade in whole shares for this planning flow, quantities should be integers. Fractional share support is out of scope.

## Frontend Flow

```text
Portfolio editor
  |
  | add ticker + target %
  v
Allocation validation
  |
  | enter contribution amount
  v
Fetch quotes
  |
  v
Calculation result table
```

Expected UI areas:

- Ticker entry/search.
- Portfolio allocation table.
- Contribution input in BRL.
- Calculate action.
- Result table with quantity to buy and cash remainder.
- Error/empty/loading states.

## Backend Flow

```text
GET /api/market/quotes?symbols=PETR4,VALE3
  -> validate symbols
  -> request brapi quote endpoint
  -> normalize response
  -> return app DTO
```

Provider failures should return clear API errors, not raw provider payloads.

## Configuration

Use an environment variable for the provider token:

```text
BRAPI_API_TOKEN
```

The app can allow local limited testing with tokenless provider calls only if the selected symbols are supported by the provider's tokenless test mode. Production should require the token.

## Risks

- Free provider limits may block frequent refreshes.
- Quotes may be delayed depending on provider plan and market availability.
- Ticker validation must handle renamed, unavailable, or mistyped symbols.
- Allocation percentages may not produce exact spending because share quantities are whole numbers.

## Persistence Extension

The second step persists the working portfolio in SQLite.

SQLite database:

```text
data/portfolio.sqlite
```

Tables:

```text
portfolio_allocations
  symbol TEXT PRIMARY KEY
  target_percent REAL NOT NULL
  updated_at TEXT NOT NULL

purchases
  id INTEGER PRIMARY KEY AUTOINCREMENT
  symbol TEXT NOT NULL
  quantity INTEGER NOT NULL
  purchase_price REAL NOT NULL
  total_spent REAL NOT NULL
  purchased_at TEXT NOT NULL
```

Backend endpoints:

```text
GET /api/portfolio
PUT /api/portfolio/allocations
POST /api/portfolio/purchases/from-plan
GET /api/portfolio/positions
```

Profit/loss is calculated from recorded purchases:

```text
averagePrice = totalInvested / quantity
currentValue = quantity * currentPrice
profitLoss = currentValue - totalInvested
profitLossPercent = profitLoss / totalInvested * 100
```

The frontend saves allocation changes automatically and records purchases only when the user explicitly confirms the suggested plan.
