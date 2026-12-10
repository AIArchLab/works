# SPEC v0.5.0

## Core principle

The story must be clear. Sample numbers are fictional and are not presented as operational results. Each exception is one sentence: who, how much, what may have caused it, and what to check first.

Sample: Store 03, Sample Ingredient 1, used 18% more than estimated; possible causes are over-portioning, unrecorded waste, or a stock-count error; check those three first.

## Structure

Data stays separate. Interpretation comes together. The workbook has four sheets:

1. `01_貼資料` — paste sales and inventory data from existing tables.
2. `02_配方` — ingredients, dishes, standard usage, and fictional sample unit prices.
3. `03_計算` — 135 rows at store-by-ingredient grain, with usage variance, sample unit price, estimated cost, actual cost, and cost variance; formulas locked here.
4. `04_儀表板` — the client-facing dashboard: one table and one chart.

## Dashboard

- Top: one store-by-ingredient table with per-store actual-cost totals using fictional sample unit prices. Red means above tolerance; green means within tolerance.
- Below: one chart only, estimated vs actual usage as a bar chart.
- Below: Q&A. Select a question and get a direct answer. The Q&A is formula-driven inside Excel; it is not a model, does not connect online, and is not generative AI.
- Stores belong in the table. The chart is a picture of the table, not a store chart.

The grain is store by ingredient: 135 rows. It is not one cost per store and not one cost per ingredient.

Variance states are accurate estimate, within tolerance, and above tolerance. Color carries the first read.

Edge cases: theoretical usage 0 with actual usage above 0 is above tolerance and shows no-theoretical-usage, not 0% accurate. A fully blank inventory row is insufficient data, not a -100% exception.

Input limit: the paste area is a sample format. Owner order-rate and purchasing tables require agreed field mapping before conversion; this MVP does not claim to ingest them directly.

Sample Q&A: ask what is wrong at Store 03; answer Sample Ingredient 1 at +18%, then check portioning, waste, and stock count.

## Acceptance A1-A10

- A1 Opens without errors.
- A2 Changing one input changes the dashboard and the story.
- A3 All 135 calculation rows have locked formulas; pasted data cannot overwrite them.
- A4 `04_儀表板` has one table and one chart only.
- A5 Red means above tolerance; green means within tolerance.
- A6 The Store 03 sample story is clear in one sentence.
- A7 Q&A answers when a question is selected.
- A8 Paste areas and calculation areas stay separate.
- A9 No real client prices or supplier names; all sample content is de-identified.
- A10 Excel itself is the dashboard. A slide deck is static; the workbook is live.
