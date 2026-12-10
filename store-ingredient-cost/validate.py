#!/usr/bin/env python3
"""Validate the synthetic 15-store ingredient-cost workbook (SPEC v0.6.1, A1-A10)."""
from pathlib import Path
import sys, zipfile
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent
DEFAULT_XLSX = ROOT / "store-ingredient-cost.xlsx"
EXPECTED_SHEETS = ["01_貼資料", "02_配方", "03_計算", "04_儀表板", "05_門市成本"]
ERROR_VALUES = {"#REF!", "#VALUE!", "#DIV/0!", "#NAME?", "#N/A", "#NUM!", "#NULL!"}

def is_formula(v): return isinstance(v, str) and v.startswith("=")

def main():
    path = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_XLSX
    results = []
    def check(code, ok, detail): results.append((code, bool(ok), detail))
    if not path.exists():
        print(f"A1 FAIL workbook not found: {path}"); return 1
    try:
        with zipfile.ZipFile(path) as archive: bad = archive.testzip()
        wb = load_workbook(path, data_only=False)
        wbv = load_workbook(path, data_only=True)
        errors = [f"{ws.title}!{c.coordinate}={c.value}" for ws in wbv.worksheets
                  for row in ws.iter_rows() for c in row if c.value in ERROR_VALUES]
        check("A1", bad is None and wb.sheetnames == EXPECTED_SHEETS and not errors,
              f"sheets={wb.sheetnames}; formula_errors={errors[:5]}")
    except Exception as exc:
        print(f"A1 FAIL cannot open workbook: {exc}"); return 1

    ws_in, ws_rec = wb["01_貼資料"], wb["02_配方"]
    ws_calc, ws_dash, ws_store = wb["03_計算"], wb["04_儀表板"], wb["05_門市成本"]
    v_calc, v_dash, v_store = wbv["03_計算"], wbv["04_儀表板"], wbv["05_門市成本"]

    calc_formulas = [ws_calc.cell(row=r, column=c).value for r in range(5,140) for c in range(7,28)]
    helper_formulas = [ws_calc.cell(row=r, column=c).value for r in range(5,140) for c in range(28,50)]
    dash_formulas = [ws_dash.cell(row=r, column=c).value for r in range(5,20) for c in range(2,12)]
    a2 = (all(is_formula(v) for v in calc_formulas)
          and any("COUNTIF" in str(v) and "MATCH" in str(v) for v in helper_formulas)
          and all(is_formula(v) and ("03_計算" in v or "05_門市成本" in v) for v in dash_formulas)
          and is_formula(ws_dash["B41"].value) and "03_計算" in ws_dash["B41"].value
          and is_formula(ws_store["D5"].value))
    check("A2", a2, "keyed 01/02 inputs feed locked 03; 04/05 read 03")

    keys = [(ws_calc.cell(row=r,column=1).value, ws_calc.cell(row=r,column=4).value) for r in range(5,140)]
    locked = all(ws_calc.cell(row=r,column=c).protection.locked for r in range(5,140) for c in range(7,50))
    headers = [ws_calc.cell(row=4,column=c).value for c in range(1,28)]
    money_ok = all(h in headers for h in ["加權平均單價","理論成本","實際成本","總差異金額","報廢金額","扣報廢後差異金額","扣報廢後差異率","異常狀態","資料狀態"])
    edge_ok = all("無理論用量，有實耗" in str(ws_calc.cell(row=r,column=25).value) for r in range(5,140))
    check("A3", len(keys)==135 and len(set(keys))==135 and locked and money_ok and edge_ok and ws_calc.protection.sheet,
          f"rows=135 unique={len(set(keys))} locked={locked} protected={ws_calc.protection.sheet}")

    matrix_headers = [ws_dash.cell(row=4,column=c).value for c in range(1,12)]
    helper_hidden = all(ws_dash.column_dimensions[col].hidden for col in "LMNOPQRSTU")
    check("A4", len(ws_dash._charts)==1 and matrix_headers[0]=="門市"
          and matrix_headers[1:10]==[f"範例食材{i}" for i in range(1,10)]
          and matrix_headers[10]=="實際成本" and helper_hidden
          and ws_dash["B21"].value=="ST03" and is_formula(ws_dash["A22"].value),
          f"charts={len(ws_dash._charts)} matrix=15x9+actual_cost helper_hidden={helper_hidden}")

    cf = []
    for cond in ws_dash.conditional_formatting:
        for rule in cond.rules:
            fg = ""
            if rule.dxf and rule.dxf.fill and rule.dxf.fill.fgColor and rule.dxf.fill.fgColor.rgb:
                fg = str(rule.dxf.fill.fgColor.rgb)
            cf.append((str(cond.sqref), " ".join(rule.formula or []), fg))
    check("A5", any("B5:J19" in r and "02_配方" in f and "FFC7CE" in fg for r,f,fg in cf)
          and any("B5:J19" in r and "02_配方" in f and "C6EFCE" in fg for r,f,fg in cf)
          and any("E5E7EB" in fg for r,f,fg in cf),
          f"conditional_formatting={cf}")

    story = v_calc["AA23"].value or ""
    check("A6", "門市03" in story and "範例食材1" in story and "18%" in story
          and "份量" in story and "盤點" in story and story.count("。")==1
          and abs((v_calc["X23"].value or 0)-0.18) < 1e-9, story)

    questions = ["門市03有什麼問題？","哪一間門市異常最多？","哪一種食材異常最多？","整體有幾項異常？"]
    qa_ok = any(dv.type=="list" and all(q in str(dv.formula1) for q in questions)
                for dv in ws_dash.data_validations.dataValidation)
    answer = v_dash["B41"].value or ""
    check("A7", qa_ok and ws_dash["A39"].value=="問答（選問題，直接答）"
          and ws_dash["A43"].value=="註：問答由 Excel 公式驅動，不是模型、不是連網、不是生成式 AI。"
          and is_formula(ws_dash["B41"].value) and "$B$40" in ws_dash["B41"].value
          and "門市03" in answer and "範例食材1" in answer and "+18%" in answer,
          f"questions=4; answer={answer}")

    sales_keys = [ws_in.cell(row=r,column=12).value for r in range(7,52)]
    inv_keys = [ws_in.cell(row=r,column=13).value for r in range(73,208)]
    recipe_values = [ws_rec.cell(row=r,column=c).value for r in range(8,11) for c in range(4,13)]
    check("A8", all(is_formula(v) for v in sales_keys+inv_keys)
          and all(isinstance(v,(int,float)) for v in recipe_values)
          and ws_rec["B3"].value==0.02 and ws_rec["B4"].value==0.05
          and all(is_formula(v) for v in calc_formulas),
          f"keyed_sales={len(sales_keys)} keyed_inventory={len(inv_keys)} recipe_numeric={len(recipe_values)}")

    texts = [c.value for ws in wb.worksheets for row in ws.iter_rows() for c in row
             if isinstance(c.value,str) and not c.value.startswith("=")]
    joined = "\n".join(texts)
    forbidden = ["Tasker", "TK26120711KSSD07", "供應商", "客戶名稱", "公司名稱"]
    check("A9", all(f"範例食材{i}" in joined for i in range(1,10))
          and "合成示範資料" in joined and not any(w in joined for w in forbidden),
          f"forbidden_found={[w for w in forbidden if w in joined]}")

    chart = ws_dash._charts[0] if ws_dash._charts else None
    refs = [s.val.numRef.f for s in chart.series if s.val and s.val.numRef] if chart else []
    chart_helpers = [ws_dash.cell(row=r,column=c).value for r in range(4,13) for c in (14,15)]
    complete = v_store["K20"].value
    check("A10", chart is not None and chart.type=="col" and len(chart.series)==2
          and all(is_formula(v) and "NA()" in v and "03_計算" in v for v in chart_helpers)
          and complete=="15/15 店完整"
          and isinstance(v_store["D20"].value,(int,float))
          and isinstance(v_store["E20"].value,(int,float))
          and isinstance(v_store["J20"].value,(int,float))
          and len(ws_dash._images)==0,
          f"chart_refs={refs} chain={complete} theory={v_store['D20'].value} actual={v_store['E20'].value} actual_rate={v_store['J20'].value}")

    failed = 0
    for code, ok, detail in results:
        print(f"{code} {'PASS' if ok else 'FAIL'} {detail}")
        failed += 0 if ok else 1
    print(f"RESULT {'PASS' if failed==0 else 'FAIL'} {len(results)-failed}/{len(results)}")
    return 0 if failed==0 else 1

if __name__ == "__main__":
    raise SystemExit(main())
