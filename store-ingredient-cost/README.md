# store-ingredient-cost

A live Excel sample that estimates, by store and ingredient, theoretical ingredient cost, actual consumption cost, and where the signed difference is largest.

**Status:** Sample
**Evidence state:** Workbook structure, formulas, dashboard, store summary, Q&A, acceptance checks A1-A10, and scenario tests verified locally on 2026-12-10. All values are synthetic and are not operational results.
**Scenario and data:** fictional. Any resemblance to real organizations is coincidental.

## Assumed method

Monthly, NT$ ex-tax, ingredients only. The demo excludes packaging, labour, rent, inter-store transfers, and central-kitchen semi-finished goods. It is a management estimate of store consumption, not a real client's cost, financial reconciliation, or integration commitment.

- Theoretical quantity = servings by store/period/dish × standard usage per ingredient. Actual servings take priority. Without servings, an order rate is restored only as rate × its matching base: per-100-orders rate ÷ 100 × orders, or sales-share rate × total applicable servings. An order-share rate where one order can contain multiple servings cannot restore servings.
- Actual total consumption = opening quantity + net purchases − ending quantity. Actual cost = opening amount + net purchase amount − ending amount.
- Weighted-average price = (opening amount + net purchase amount) ÷ (opening quantity + net purchase quantity); ending amount = ending quantity × that price. Purchases are not consumption.
- Recorded waste is already inside the stock-count difference. It is shown separately and is not deducted or added again in actual cost. Status uses after-recorded-waste difference = actual − theoretical − recorded waste.
- Cost rate = theoretical or actual cost ÷ the same store-period ex-tax net revenue. The chain rate sums complete-store costs and revenue; it never averages store percentages.

Each exception is one sentence: who, how much, what may have caused it, and what to check first. The sample story is Store 03, Sample Ingredient 1, 18% over theoretical after recorded waste.

## How to use / run

Open `store-ingredient-cost.xlsx`.

1. Paste keyed sales/order-rate, revenue, inventory, and purchase-detail rows into the yellow cells on `01_貼資料`. Store code + period + dish/ingredient code identify rows; paste order does not matter. Purchase detail IDs are de-duplicated; returns use negative quantity/amount. Explicit zero waste and explicit no-purchase confirmation are required where applicable.
2. Adjust standard usage, fixed base units, or demo thresholds on `02_配方`. Blank recipe cells mean missing, not zero. Demo thresholds are 2% accurate / 5% anomaly and are not an industry benchmark.
3. Read the locked 135-row calculation on `03_計算`, the one-table/one-chart dashboard and formula-driven Q&A on `04_儀表板`, and completeness-aware store totals on `05_門市成本`.
4. Incomplete store totals display as known subtotals (`x/9，未完整`), not complete totals or cost rates. Missing price downgrades amounts only; unknown amounts are never shown as NT$0.

The Q&A is formula-driven inside Excel; it is not a model, does not connect online, and is not generative AI.

To rebuild and validate:

```bash
python3 build_mvp.py
python3 recalc_xlsx.py store-ingredient-cost.xlsx
python3 validate.py
python3 test_scenarios.py
```

## Contents

- `store-ingredient-cost.xlsx` — live Excel sample workbook
- `SPEC.md` — SPEC v0.6.1 and acceptance criteria A1-A10
- `build_mvp.py` — reproducible workbook generator
- `validate.py` — A1-A10 acceptance validator
- `test_scenarios.py` — 31 mutated-copy scenario checks
- `recalc_xlsx.py` — local LibreOffice recalculation helper used by the scenario tests (requires soffice/libreoffice on PATH)
- `requirements.txt` — Python dependency for generation and validation
- `manifest.json` — work metadata

## Technical Stacks

- Excel workbook with live formulas, conditional formatting, data validation, sheet protection, and one native bar chart
- Python 3 with openpyxl for reproducible generation and validation
- LibreOffice-compatible formulas for recalculation checks

## Limits

This is a synthetic sample using an assumed cost method. It does not prove cost savings, operational accuracy, readiness for a specific business, or fit to any real source-table format. Real use would require agreed field definitions, units, recipe standards, price basis, revenue scope, transfer handling, and exception-cause review. Unsupported transfer rows are flagged and excluded from actual cost in this demo.
