# Add Contribution Rebalancing

## Summary

Add a contribution rebalancing mode for future monthly deposits. Instead of distributing each new contribution only by target percentages, the planner should consider the user's saved positions, current market values, and target allocation to suggest buys that move the whole portfolio closer to the target.

## Why

The current planner can save allocations and record purchases, but the next contribution is still calculated as if the portfolio were empty. After market movement and previous purchases, some assets may already be above target while others are below target. New contributions should preferentially buy underweight assets and avoid adding to overweight assets unless there is enough contribution left.

## Proposed Scope

- Use saved purchases from SQLite as the current portfolio position.
- Fetch current quotes for all assets with saved allocation and/or saved position.
- Calculate current value per asset, total current portfolio value, and projected total value after the new contribution.
- Calculate the target value per asset after adding the contribution.
- Calculate each asset's deficit: `targetProjectedValue - currentValue`.
- Suggest buys using the new contribution, prioritizing assets with positive deficits.
- Reuse remaining cash to minimize idle money without making the portfolio materially worse.
- Show the user why each suggested buy happened: current value, target value, deficit, suggested quantity, and remaining cash.
- Keep the existing "mark suggested as bought" flow.

## Non-Goals

- Do not sell overweight assets.
- Do not execute brokerage orders.
- Do not support fractional shares.
- Do not provide investment recommendations beyond respecting the user-defined target allocation.
- Do not introduce multiple named portfolios in this change.

## Open Questions

- Should assets with no current position but a target allocation receive priority over underweight existing assets with similar deficit?
- Should the user be able to choose between "strict rebalance" and "minimize cash leftover" modes?
- Should the planner show drift percentages before and after the suggested contribution?
