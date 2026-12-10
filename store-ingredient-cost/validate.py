#!/usr/bin/env python3
"""Validate the 15-store ingredient-cost MVP against acceptance A1-A10."""

from pathlib import Path
import sys
import zipfile

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent
DEFAULT_XLSX = ROOT / "store-ingredient-cost.xlsx"
EXPECTED_SHEETS = ["01_貼資料", "02_配方", "03_計算", "04_儀表板"]
ERROR_VALUES = {"#REF!", "#VALUE!", "#DIV/0!", "#NAME?", "#N/A", "#NUM!", "#NULL!"}


def is_formula(value):
    return isinstance(value, str) and value.startswith("=")


def main():
    path = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_XLSX
    results = []

    def check(code, ok, detail):
        results.append((code, bool(ok), detail))

    if not path.exists():
        print(f"A1 FAIL workbook not found: {path}")
        return 1

    # A1: archive/workbook opens, exact sheets, cached values have no errors.
    try:
        with zipfile.ZipFile(path) as archive:
            bad_member = archive.testzip()
        wb_formula = load_workbook(path, data_only=False)
        wb_value = load_workbook(path, data_only=True)
        errors = []
        for ws in wb_value.worksheets:
            for row in ws.iter_rows():
                for cell in row:
                    if cell.value in ERROR_VALUES:
                        errors.append(f"{ws.title}!{cell.coordinate}={cell.value}")
        check(
            "A1",
            bad_member is None and wb_formula.sheetnames == EXPECTED_SHEETS and not errors,
            f"sheets={wb_formula.sheetnames}; formula_errors={errors[:5]}",
        )
    except Exception as exc:  # pragma: no cover - validation report path
        print(f"A1 FAIL cannot open workbook: {exc}")
        return 1

    ws_in = wb_formula["01_貼資料"]
    ws_recipe = wb_formula["02_配方"]
    ws_calc = wb_formula["03_計算"]
    ws_dash = wb_formula["04_儀表板"]
    val_calc = wb_value["03_計算"]
    val_dash = wb_value["04_儀表板"]

    # A2: live dependency chain 01/02 -> 03 -> dashboard table/story/Q&A.
    calc_formulas = [ws_calc.cell(row=r, column=c).value for r in range(5, 140) for c in range(3, 13)]
    dash_formulas = [ws_dash.cell(row=r, column=c).value for r in range(5, 20) for c in range(2, 11)]
    a2 = (
        all(is_formula(v) and "01_貼資料" in v and "02_配方" in v for v in calc_formulas[0::10])
        and all(is_formula(v) and "01_貼資料" in v and "COUNT" in v for v in calc_formulas[1::10])
        and all(is_formula(v) and "03_計算" in v for v in dash_formulas)
        and is_formula(ws_dash["B41"].value)
        and "03_計算" in ws_dash["B41"].value
    )
    check("A2", a2, "01/02 inputs feed 03 formulas; dashboard table and answer read 03")

    # A3: exactly 135 calculation rows, formulas present and locked/protected.
    calc_keys = [(ws_calc.cell(row=r, column=1).value, ws_calc.cell(row=r, column=2).value) for r in range(5, 140)]
    locked = all(
        ws_calc.cell(row=r, column=c).protection.locked
        for r in range(5, 140)
        for c in range(3, 13)
    )
    edge_ok = all("無理論用量" in str(v) for v in calc_formulas[3::10]) and all("資料不足" in str(v) for v in calc_formulas[4::10])
    money_ok = [ws_calc.cell(row=4, column=c).value for c in range(9, 13)] == ["範例單價", "預估成本", "實際成本", "差異金額"]
    check(
        "A3",
        len(calc_keys) == 135
        and len(set(calc_keys)) == 135
        and all(is_formula(v) for v in calc_formulas)
        and locked
        and edge_ok
        and money_ok
        and ws_calc.protection.sheet,
        f"rows={len(calc_keys)} unique={len(set(calc_keys))} locked={locked} protected={ws_calc.protection.sheet}",
    )

    # A4: dashboard has one visible 15x9 matrix plus store cost totals, and exactly one chart.
    matrix_headers = [ws_dash.cell(row=4, column=c).value for c in range(1, 12)]
    matrix_stores = [ws_dash.cell(row=r, column=1).value for r in range(5, 20)]
    helper_hidden = all(ws_dash.column_dimensions[col].hidden for col in "LMNOPQRS")
    check(
        "A4",
        len(ws_dash._charts) == 1
        and matrix_headers[0] == "門市"
        and matrix_headers[1:10] == [f"範例食材{i}" for i in range(1, 10)]
        and matrix_headers[10] == "實際成本總計（元）"
        and all(is_formula(ws_dash.cell(row=r, column=11).value) and "SUMIF" in ws_dash.cell(row=r, column=11).value for r in range(5, 20))
        and matrix_stores == [f"門市{i:02d}" for i in range(1, 16)]
        and helper_hidden,
        f"charts={len(ws_dash._charts)} matrix=15x9+cost_total helper_columns_hidden={helper_hidden}",
    )

    # A5: red/green conditional formatting is driven by the tolerance cell.
    cf_text = []
    for conditional in ws_dash.conditional_formatting:
        for rule in conditional.rules:
            fill = rule.dxf.fill if rule.dxf else None
            fg = ""
            if fill and fill.fgColor and fill.fgColor.rgb:
                fg = str(fill.fgColor.rgb)
            cf_text.append((str(conditional.sqref), " ".join(rule.formula or []), fg))
    has_red = any("B5:J19" in rng and "02_配方" in formula and "FFC7CE" in fg for rng, formula, fg in cf_text)
    has_green = any("B5:J19" in rng and "02_配方" in formula and "C6EFCE" in fg for rng, formula, fg in cf_text)
    check("A5", has_red and has_green, f"conditional_formatting={cf_text}")

    # A6: Store 03 / ingredient 1 story is one clear sentence.
    story = val_calc["H23"].value or ""
    check(
        "A6",
        "門市03" in story
        and "範例食材1" in story
        and "18%" in story
        and "份量給太多" in story
        and "報廢沒記" in story
        and "盤點算錯" in story
        and story.count("。") == 1,
        story,
    )

    # A7: four Q&A choices exist; B41 is a live formula keyed to B40.
    validations = list(ws_dash.data_validations.dataValidation)
    questions = [
        "門市03有什麼問題？",
        "哪一間門市異常最多？",
        "哪一種食材異常最多？",
        "整體有幾項高於誤差？",
    ]
    qa_ok = any(
        dv.type == "list" and all(q in str(dv.formula1) for q in questions)
        for dv in validations
    )
    answer_formula = ws_dash["B41"].value or ""
    answer = val_dash["B41"].value or ""
    check(
        "A7",
        qa_ok
        and ws_dash["A39"].value == "問答（選問題，直接答）"
        and "公式驅動" in str(ws_dash["A43"].value)
        and "不是模型" in str(ws_dash["A43"].value)
        and "不是連網" in str(ws_dash["A43"].value)
        and "不是生成式 AI" in str(ws_dash["A43"].value)
        and ws_dash["B40"].value == "門市03有什麼問題？"
        and is_formula(answer_formula)
        and "$B$40" in answer_formula
        and all(q in answer_formula for q in questions[:3])
        and "COUNTIF" in answer_formula
        and "門市03" in answer
        and "範例食材1" in answer
        and "+18%" in answer
        and "份量" in answer
        and "報廢" in answer
        and "盤點" in answer,
        f"questions={len(questions)}; question={ws_dash['B40'].value}; answer={answer}",
    )

    # A8: paste/input areas are values; calculation/dashboard are formulas.
    paste_values = [ws_in.cell(row=r, column=c).value for r in range(6, 21) for c in range(2, 5)]
    paste_values += [ws_in.cell(row=r, column=c).value for r in range(24, 159) for c in range(3, 7)]
    recipe_values = [ws_recipe.cell(row=r, column=c).value for r in range(8, 12) for c in range(2, 11)]
    check(
        "A8",
        all(isinstance(v, (int, float)) for v in paste_values)
        and all(isinstance(v, (int, float)) for v in recipe_values)
        and all(is_formula(v) for v in calc_formulas),
        f"paste_numeric_cells={len(paste_values)} recipe_numeric_cells={len(recipe_values)}",
    )

    # A9: de-identified sample only; sample prices are fictional, no supplier/client identifiers.
    all_text = []
    for ws in wb_formula.worksheets:
        for row in ws.iter_rows():
            for cell in row:
                if isinstance(cell.value, str) and not cell.value.startswith("="):
                    all_text.append(cell.value)
    joined = "\n".join(all_text)
    forbidden = ["供應商", "NT$", "新台幣", "客戶名稱", "公司名稱"]
    sample_labels = all(f"範例食材{i}" in joined for i in range(1, 10))
    check(
        "A9",
        sample_labels and "範例單價" in joined and not any(word in joined for word in forbidden),
        f"sample_labels={sample_labels} forbidden_found={[w for w in forbidden if w in joined]}",
    )

    # A10: Excel itself is the live dashboard: one bar chart, formula table,
    # formula Q&A, and no static picture/PPT substitute in the workbook.
    chart = ws_dash._charts[0] if ws_dash._charts else None
    chart_refs = []
    if chart:
        for series in chart.series:
            if series.val and series.val.numRef:
                chart_refs.append(series.val.numRef.f)
    helper_formulas = [ws_dash.cell(row=r, column=c).value for r in range(4, 13) for c in (13, 14)]
    check(
        "A10",
        chart is not None
        and chart.type == "col"
        and len(chart.series) == 2
        and all(is_formula(v) and "SUMIF" in v and "03_計算" in v for v in helper_formulas)
        and all(is_formula(v) for v in dash_formulas)
        and len(ws_dash._images) == 0,
        f"chart_type={getattr(chart, 'type', None)} series={len(chart.series) if chart else 0} refs={chart_refs}",
    )

    failed = 0
    for code, ok, detail in results:
        print(f"{code} {'PASS' if ok else 'FAIL'} {detail}")
        failed += 0 if ok else 1
    print(f"RESULT {'PASS' if failed == 0 else 'FAIL'} {len(results) - failed}/{len(results)}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
