# Add Stock Portfolio Planner

## Summary

Create a portfolio planning feature for Brazilian stocks where the user builds a target allocation, enters a contribution amount, and receives a suggested number of shares to buy per asset based on current market prices.

## Why

Investors who make recurring contributions need a simple way to translate a target portfolio allocation into actionable purchase quantities. Today the project has the app structure, but no domain flow for selecting B3 assets, defining allocation percentages, fetching updated prices, and calculating buy quantities.

## Proposed Scope

- Let the user search/add Brazilian stock tickers to a portfolio.
- Let the user define the target percentage of each stock in the portfolio.
- Let the user enter a contribution amount in BRL.
- Fetch updated quote data for selected B3 tickers through the backend.
- Calculate the suggested quantity of shares to buy for each asset.
- Show the expected amount allocated, estimated spent amount, and unallocated cash remainder.
- Validate common input issues such as invalid ticker, percentage total different from 100%, zero/negative contribution, and unavailable price.

## Data Provider Recommendation

Use brapi.dev as the primary market data provider for the MVP.

Reasons:
- It is focused on Brazilian financial data and B3 symbols.
- It exposes quote endpoints for one or more Brazilian stocks.
- It supports ticker discovery/validation endpoints.
- It returns data in JSON and can be integrated cleanly from the NestJS backend.
- It allows limited tokenless testing for selected symbols, while production usage should use an API token on the backend.

Alternative considered:
- Alpha Vantage can be useful for global equities, but it is less focused on B3-specific product needs and generally has stricter free-tier limits for frequent quote usage.

## Non-Goals

- Do not implement brokerage order execution.
- Do not provide financial advice or asset recommendations.
- Do not optimize a full rebalance against existing holdings in the first version.
- Do not expose API provider tokens to the frontend.
- Do not support fractional shares unless the provider/brokerage model is explicitly added later.

## Open Questions

- Should the first version support only stocks, or also FIIs and ETFs?
- Should the user be able to save multiple portfolios, or only work with one draft portfolio locally?
- Should the calculation consider current holdings immediately, or only allocate a fresh contribution by target percentages?
