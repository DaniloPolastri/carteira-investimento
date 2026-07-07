# Portfolio Planning Spec

## ADDED Requirements

### Requirement: Add Assets To Portfolio

The system SHALL allow the user to add Brazilian stock tickers to a draft portfolio.

#### Scenario: User adds a valid ticker

- **GIVEN** the user enters a supported B3 ticker
- **WHEN** the ticker is added to the portfolio
- **THEN** the ticker appears as a portfolio item with an editable target percentage

#### Scenario: User enters an invalid ticker

- **GIVEN** the user enters a ticker that cannot be validated
- **WHEN** the system checks the ticker
- **THEN** the user is informed that the asset is unavailable or invalid

### Requirement: Define Target Allocation

The system SHALL allow the user to assign a target percentage to each portfolio asset.

#### Scenario: Allocation totals 100 percent

- **GIVEN** all portfolio items have target percentages
- **WHEN** the percentages sum to 100
- **THEN** the portfolio is valid for contribution calculation

#### Scenario: Allocation does not total 100 percent

- **GIVEN** all portfolio items have target percentages
- **WHEN** the percentages do not sum to 100
- **THEN** the system prevents calculation and explains the allocation mismatch

### Requirement: Fetch Updated Stock Prices

The system SHALL fetch updated market prices for selected Brazilian stocks through the backend.

#### Scenario: Quotes are available

- **GIVEN** the portfolio contains supported tickers
- **WHEN** the user requests a calculation
- **THEN** the backend returns normalized quote data for each ticker

#### Scenario: Quote is unavailable

- **GIVEN** at least one selected ticker has no available price
- **WHEN** the user requests a calculation
- **THEN** the system identifies which ticker cannot be priced

### Requirement: Calculate Shares To Buy

The system SHALL calculate how many whole shares of each asset should be bought from a contribution amount.

#### Scenario: Calculate quantity for each asset

- **GIVEN** a contribution amount, valid target percentages, and current prices
- **WHEN** the system calculates the purchase plan
- **THEN** each asset receives `floor(targetAmount / currentPrice)` as the suggested quantity

#### Scenario: Calculate unallocated cash

- **GIVEN** the suggested quantity for each asset
- **WHEN** the system calculates estimated spending
- **THEN** the result includes estimated spent amount and unallocated cash per asset and in total

### Requirement: Keep Provider Token Server-Side

The system SHALL call the market data provider from the backend.

#### Scenario: Frontend requests quotes

- **GIVEN** the frontend needs market prices
- **WHEN** it requests quotes
- **THEN** it calls the application backend instead of calling the external provider directly

#### Scenario: Backend authenticates with provider

- **GIVEN** the backend has a provider token configured
- **WHEN** it calls the market data provider
- **THEN** it sends the token server-side and never exposes it to browser code

### Requirement: Persist Portfolio Allocation

The system SHALL persist the current portfolio allocation in SQLite whenever the user changes it.

#### Scenario: User edits allocation

- **GIVEN** the user changes tickers or target percentages
- **WHEN** the frontend sends the updated allocation
- **THEN** the backend stores the latest allocation in SQLite

#### Scenario: User opens the planner again

- **GIVEN** a saved allocation exists
- **WHEN** the frontend loads the planner
- **THEN** the saved allocation is loaded instead of only using default sample assets

### Requirement: Record Suggested Purchases

The system SHALL allow the user to mark suggested purchases as bought.

#### Scenario: User confirms suggested purchase plan

- **GIVEN** the system calculated suggested quantities to buy
- **WHEN** the user marks the plan as bought
- **THEN** the backend records each non-zero quantity purchase with ticker, quantity, purchase price, total spent, and purchase date

#### Scenario: Suggested quantity is zero

- **GIVEN** a calculated asset has quantity zero
- **WHEN** the user marks the plan as bought
- **THEN** the backend does not create a purchase row for that asset

### Requirement: Show Profit And Loss

The system SHALL show profit or loss for bought positions by comparing purchase cost with current market price.

#### Scenario: Current price is above average purchase price

- **GIVEN** the user has recorded purchases for an asset
- **WHEN** current quote data is available
- **THEN** the system shows positive profit and profit percentage for that position

#### Scenario: Current price is below average purchase price

- **GIVEN** the user has recorded purchases for an asset
- **WHEN** current quote data is available
- **THEN** the system shows negative profit and loss percentage for that position
