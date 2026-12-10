# store-ingredient-cost

A live Excel dashboard that turns store-by-ingredient usage variance into one-line exception stories.

**Status:** Sample
**Evidence state:** Workbook structure, formulas, dashboard, Q&A, and acceptance checks A1-A10 verified locally on 2026-12-10. Scenario values are illustrative and are not operational results.
**Scenario and data:** fictional. Any resemblance to real organizations is coincidental.

## What it shows

The work separates data entry from interpretation. Sales and inventory inputs stay in one place, recipe standards stay in another, calculation is locked, and the dashboard brings the result together as one store-by-ingredient table, one estimated-vs-actual bar chart, per-store actual-cost totals using fictional sample unit prices, and a selectable Q&A.

Each exception is framed as one sentence: who, how much, what may have caused it, and what to check first. The sample story is Store 03, Sample Ingredient 1, 18% over estimate, with portioning, unrecorded waste, and stock-count error as the first checks.

## How to use / run

Open `store-ingredient-cost.xlsx`.

1. Paste sales and inventory values into the yellow cells on `01_貼資料`.
2. Adjust standard usage, fictional sample unit prices, or tolerance on `02_配方` when needed.
3. Read the locked 135-row calculation on `03_計算`.
4. Use `04_儀表板`: red means above tolerance, green means within tolerance. Select a question in the Q&A area to get a formula-driven answer. The Q&A is formula-driven inside Excel; it is not a model, does not connect online, and is not generative AI.

To rebuild and validate the workbook:

```bash
python3 build_mvp.py
python3 validate.py
```

## Contents

- `store-ingredient-cost.xlsx` — the live Excel dashboard MVP
- `SPEC.md` — SPEC v0.5.0 and acceptance criteria A1-A10
- `build_mvp.py` — reproducible workbook generator
- `validate.py` — A1-A10 acceptance validator
- `requirements.txt` — Python dependency for generation and validation
- `manifest.json` — work metadata

## Technical Stacks

- Excel workbook with live formulas, conditional formatting, data validation, sheet protection, and one native bar chart
- Python 3 with openpyxl for reproducible generation and validation
- LibreOffice-compatible formulas for recalculation checks

## Limits

This is a sample MVP with fictional stores, dishes, ingredients, and values. It does not prove cost savings, operational accuracy, or readiness for a specific business. Real deployment requires the owner's actual source tables, agreed field mapping for order-rate and purchasing data, units, recipe standards, unit-price basis, whether cost rate uses revenue, tolerance rules, and review of exception causes. The sample unit prices and totals are illustrative only.
