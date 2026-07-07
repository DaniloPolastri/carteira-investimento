# Tasks

## 1. Shared Types And Calculation

- [x] Add shared DTOs for rebalancing contribution request/result.
- [x] Add calculation helpers for current value, target projected value, deficit, projected percent, and allocation drift.
- [x] Add unit tests for underweight/overweight scenarios.
- [x] Add unit tests for cash minimization after deficit-based buys.

## 2. Backend Rebalancing Endpoint

- [x] Add a portfolio service method to calculate contribution rebalancing from saved allocations and purchases.
- [x] Fetch quotes for all allocation and position symbols.
- [x] Add `POST /api/portfolio/rebalance-contribution`.
- [x] Return clear errors for missing allocation, invalid contribution, and unavailable quotes.
- [x] Ensure rebalancing results can be recorded by the existing purchase recording flow.

## 3. Frontend Rebalancing UI

- [x] Add a "Rebalancear aporte" action next to the current calculate action.
- [x] Display current value, target value, deficit, suggested quantity, projected value, and projected percent.
- [x] Make the existing "mark suggested as bought" button work for rebalancing results.
- [x] Show empty/error states when there are no saved positions or no saved allocation.

## 4. Verification And Documentation

- [x] Add backend tests for the rebalancing endpoint.
- [x] Add frontend tests for rendering rebalancing results.
- [x] Document how next-month contribution rebalancing works.
- [x] Document that the system only buys underweight assets and does not sell overweight positions.
