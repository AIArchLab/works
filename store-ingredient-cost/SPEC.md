# SPEC v0.6.1

## Purpose and assumptions

Synthetic sample only. Monthly, NT$ ex-tax, ingredients only; no packaging, labour, rent, inter-store transfers, or central-kitchen semi-finished goods in the demo. This estimates store consumption under an assumed method. It is not a real client's cost, a financial reconciliation, or an integration commitment.

Each exception is one sentence: who, how much, what may have caused it, and what to check first. Sample: Store 03, Sample Ingredient 1, 18% over theoretical after recorded waste; check portioning, unrecorded waste, and stock count first.

## Method

- Theoretical quantity = servings by store/period/dish × standard usage by ingredient, summed by ingredient. Actual servings take priority. Otherwise restore servings only from a matching order-rate base: per-100-orders rate ÷ 100 × orders, or sales-share rate × total applicable servings. Order-share with multi-serving orders cannot restore servings. Never use a rate as servings or multiply revenue by a rate.
- Actual total consumption = opening quantity + net purchases − ending quantity.
- Actual cost = opening amount + net purchase amount − ending amount.
- Weighted-average price = (opening amount + net purchase amount) ÷ (opening quantity + net purchase quantity). Ending amount = ending quantity × weighted-average price. Theoretical cost = theoretical quantity × the same price.
- Purchases are not consumption. Recorded waste is already in the count difference: show waste quantity/amount separately; do not deduct or add it again in actual cost.
- Total difference = actual − theoretical. After-recorded-waste difference = actual − theoretical − recorded waste. Signed quantity and amount are shown; negative does not by itself prove savings. Red/green status uses after-recorded-waste difference ÷ theoretical.
- Theoretical/actual cost rates use the same store-period ex-tax net revenue denominator. Chain rate = summed complete-store cost ÷ summed complete-store revenue, never an average of percentages. Rate differences are percentage points.

## Structure

1. `01_貼資料` — keyed inputs by store code + period + dish/ingredient code; paste order is irrelevant.
   - Sales/order-rate rows with actual servings or rate/base/base-type.
   - Store-period ex-tax net revenue.
   - Inventory: opening quantity/amount, ending quantity, recorded waste (explicit 0 if none), no-purchase confirmation, transfer flag, fixed unit.
   - Purchase details: unique detail ID, purchase unit/quantity, conversion to base unit, base unit, ex-tax net amount or quantity + unit price, transfer flag. Duplicate detail IDs are excluded and flagged. Returns are negative. No purchases must be explicit/confirmed, not inferred from missing rows. Unsupported transfer rows are excluded from actual cost and flagged.
2. `02_配方` — standard usage per serving and fixed base units. Explicit 0 differs from blank/missing. Demo thresholds: accurate 2%, anomaly 5%, validated as 0 ≤ accurate ≤ anomaly; not an industry benchmark.
3. `03_計算` — protected 135 store-by-ingredient rows: quantities, opening/net-purchase/ending amounts, weighted-average price, theoretical/actual cost, total difference, waste, after-waste difference quantity/amount/percent, anomaly status, data status, and one-sentence story.
4. `04_儀表板` — one visible 15×9 after-waste difference table, one theoretical-vs-actual cost chart by ingredient, selected-store summary, and formula-driven Q&A. Incomplete chart totals use `#N/A` gaps. Valid 0% is distinct from no data.
5. `05_門市成本` — 15-store revenue, theoretical/actual cost, signed differences, waste cost, cost rates, completeness, and anomaly/no-theoretical-baseline/pending-error counts. Incomplete totals show known subtotal `x/9，未完整`, not a complete total or rate. Missing/non-positive revenue leaves rates blank with a reason while costs still show. Chain figures cover complete store-periods only and are labelled `x/15`.

The Q&A is formula-driven inside Excel; it is not a model, does not connect online, and is not generative AI.

## Edge-case order

Validate numeric values, unique keys, and units before arithmetic. Blank and formula `""` are not numeric; no `IFERROR(...,0)`. Blank inventory, missing ending, duplicate keys, negative actual consumption, or waste greater than actual consumption cannot enter percentage classification. Missing waste blocks only after-waste difference/percent/status; total difference may still show. Missing price downgrades amounts only and never becomes NT$0; zero amount requires the relevant quantity to be verified zero.

- Theoretical 0 and actual 0: `本期無耗用`, rate blank, not accurate.
- Theoretical 0 and actual > 0: `無理論用量，有實耗`, rate blank, quantity/amount/waste shown, excluded from percentage ranking.
- Theoretical > 0 with explicit inventory zeros: true −100% alarm.
- Theoretical > 0: absolute after-waste percent ≤2% accurate, >2% and ≤5% within tolerance, >5% anomaly; sign is retained.

## Acceptance A1-A10

- A1 Opens without formula errors; five sheets present.
- A2 Keyed inputs and recipe feed locked calculation; dashboard/store summary/Q&A update from calculation.
- A3 Exactly 135 unique store-by-ingredient calculation rows with locked formulas, money/status outputs, and edge-state logic.
- A4 Dashboard has one visible 15×9 table, actual-cost column, selected-store summary, hidden helpers, and exactly one chart.
- A5 Red means anomaly, green means within threshold, grey means no data/pending/no consumption.
- A6 Store 03 sample story is one sentence at +18% after recorded waste.
- A7 Four Q&A choices answer by formula; exact formula-driven note is retained.
- A8 Keyed paste areas and calculation areas stay separate; recipe values are explicit numbers.
- A9 Synthetic/de-identified sample only; no client, supplier, platform, or case identifiers.
- A10 Excel itself is the live dashboard; chart uses theoretical/actual cost with `#N/A` gaps for incomplete totals, and the demo store summary is complete 15/15.

The 31 scenario checks in `test_scenarios.py` cover the worked weighted-average example, zero/blank/explicit-zero edges, missing price/revenue/ingredient completeness, threshold signs and boundaries, summed chain rate, shuffled paste order, and duplicate purchase-detail exclusion.
