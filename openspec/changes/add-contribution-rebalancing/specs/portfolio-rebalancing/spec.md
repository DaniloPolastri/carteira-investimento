# Portfolio Rebalancing Spec

## ADDED Requirements

### Requirement: Rebalance New Contributions Against Existing Positions

The system SHALL calculate next-month contribution suggestions using saved positions, saved target allocation, and current market prices.

#### Scenario: Asset is below target

- **GIVEN** an asset current value is below its projected target value after the new contribution
- **WHEN** the user calculates contribution rebalancing
- **THEN** the system prioritizes buying that asset with the new contribution

#### Scenario: Asset is above target

- **GIVEN** an asset current value is above its projected target value after the new contribution
- **WHEN** the user calculates contribution rebalancing
- **THEN** the system suggests zero initial shares for that asset

### Requirement: Calculate Projected Portfolio Values

The system SHALL show how each suggested buy affects the projected portfolio.

#### Scenario: Rebalancing result is displayed

- **GIVEN** saved positions, saved allocation, current quotes, and a contribution amount
- **WHEN** the rebalancing calculation completes
- **THEN** each asset result includes current value, target projected value, deficit, suggested quantity, estimated spent, projected value, and projected percent

### Requirement: Minimize Idle Cash Without Selling

The system SHALL use remaining contribution cash to minimize idle cash while keeping the portfolio close to target allocation.

#### Scenario: Remaining cash can buy another share

- **GIVEN** the initial rebalancing pass leaves enough cash to buy at least one share
- **WHEN** the system evaluates extra buys
- **THEN** it chooses the affordable buy that produces the lowest allocation drift

#### Scenario: No share is affordable

- **GIVEN** remaining cash is lower than every available share price
- **WHEN** the calculation finishes
- **THEN** the remaining cash is reported as unallocated

### Requirement: Record Rebalanced Purchases

The system SHALL allow the user to mark rebalancing suggestions as bought.

#### Scenario: User confirms rebalancing suggestions

- **GIVEN** a rebalancing result has non-zero suggested quantities
- **WHEN** the user marks suggestions as bought
- **THEN** the backend records the purchases using current price and quantity

### Requirement: Avoid Sell Recommendations

The system SHALL NOT recommend selling overweight assets in contribution rebalancing.

#### Scenario: Asset remains overweight after contribution

- **GIVEN** an asset is overweight before the new contribution
- **WHEN** the system calculates contribution rebalancing
- **THEN** the result shows the asset context but does not suggest a sell quantity
