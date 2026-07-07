# Tasks

## 1. Shared Domain Types

- [x] Define shared DTOs for market quotes, portfolio items, and calculation results in `shared-types`.
- [x] Add validation-friendly shapes for portfolio input and quote responses.

## 2. Backend Market Data Integration

- [x] Add API configuration support for `BRAPI_API_TOKEN`.
- [x] Create a market data service in `api` for brapi.dev quote requests.
- [x] Normalize provider quote responses into app-owned DTOs.
- [x] Add an endpoint to fetch quotes by comma-separated symbols.
- [x] Handle provider errors, missing symbols, and unavailable prices.

## 3. Portfolio Calculation

- [x] Implement contribution allocation calculation using target percentages and current prices.
- [x] Round share quantities down to whole shares.
- [x] Return estimated spent amount and unallocated cash per asset and in total.
- [x] Validate contribution amount and allocation percentages.

## 4. Frontend Portfolio Planner

- [x] Build the portfolio editor screen in `frontend`.
- [x] Add ticker input/search and target percentage controls.
- [x] Add contribution amount input in BRL.
- [x] Fetch quotes through the backend.
- [x] Display calculation results in a table.
- [x] Add empty, loading, validation, and error states.

## 5. Tests

- [x] Add unit tests for the calculation rules.
- [x] Add backend tests for quote normalization and provider error handling.
- [x] Add frontend tests for validation and result rendering.

## 6. Documentation

- [x] Document required environment variables.
- [x] Document that market data comes from brapi.dev and may depend on provider limits/availability.
- [x] Document that the planner is informational and does not execute trades or provide financial advice.

## 7. SQLite Persistence

- [x] Add SQLite storage for saved allocations and purchases.
- [x] Load environment variables from `.env` for local backend runs.
- [x] Add backend endpoints to load/save allocation, record suggested purchases, and list positions.
- [x] Ignore local SQLite database files in Git.

## 8. Profit And Purchase Flow

- [x] Add shared DTOs for saved portfolio state, recorded purchases, and positions.
- [x] Calculate average purchase price, current value, profit/loss, and profit/loss percent.
- [x] Add frontend load/save flow for allocations.
- [x] Add button to mark suggested quantities as bought.
- [x] Show saved positions with purchase value, current value, and profit/loss.

## 9. Persistence Tests And Docs

- [x] Add backend tests for SQLite persistence and position calculations.
- [x] Add frontend tests for purchase confirmation flow.
- [x] Document SQLite file location and saved portfolio behavior.
