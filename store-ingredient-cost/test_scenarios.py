#!/usr/bin/env python3
"""Scenario tests: mutate workbook copies, recalculate with LibreOffice, assert values."""
from pathlib import Path
import random, shutil, subprocess, sys, tempfile
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "store-ingredient-cost.xlsx"
RECALC = Path("/opt/muse/assets/artifacts/scripts/recalc_xlsx.py")
PERIOD = "2026-11"
FAILURES = []

def check(name, cond, detail=""):
    print(f"{'PASS' if cond else 'FAIL'} {name} {detail}")
    if not cond: FAILURES.append(name)

def approx(a, b, tol=1e-6):
    return isinstance(a, (int, float)) and abs(a - b) <= tol

def recalc(wb, tmp, name):
    path = Path(tmp) / f"{name}.xlsx"
    wb.save(path)
    out = subprocess.run([sys.executable, str(RECALC), str(path)],
                         capture_output=True, text=True, timeout=180)
    if out.returncode != 0:
        raise RuntimeError(f"recalc failed {name}: {out.stdout} {out.stderr}")
    return load_workbook(path, data_only=True)

def find(ws, rows, criteria):
    for r in range(rows[0], rows[1] + 1):
        if all(ws.cell(row=r, column=c).value == v for c, v in criteria.items()):
            return r
    raise KeyError(criteria)

def sales_row(ws, store, dish): return find(ws, (7,51), {1:store, 3:dish})
def inv_row(ws, store, ing): return find(ws, (73,207), {1:store, 3:ing})
def rev_row(ws, store): return find(ws, (55,69), {1:store})
def calc_row(ws, store, ing): return find(ws, (5,139), {1:store, 4:ing})
def store_row(ws, store): return find(ws, (5,19), {1:store})

def purchase_rows(ws, store, ing):
    return [r for r in range(211,511)
            if ws.cell(row=r,column=2).value == store and ws.cell(row=r,column=4).value == ing
            and ws.cell(row=r,column=1).value]

def clear_purchases(ws, store, ing):
    rows = purchase_rows(ws, store, ing)
    for r in rows:
        for c in range(1,12): ws.cell(row=r,column=c).value = None
    return rows

def add_purchase(ws, pid, store, ing, unit, qty, amount):
    for r in range(211,511):
        if not ws.cell(row=r,column=1).value:
            vals = [pid,store,PERIOD,ing,unit,qty,1,unit,amount,None,"無"]
            for c,v in enumerate(vals,1): ws.cell(row=r,column=c).value = v
            return r
    raise RuntimeError("no purchase capacity")

def set_inventory(ws, store, ing, opening, opening_amt, ending, waste, nopurch, unit):
    r = inv_row(ws, store, ing)
    for c,v in zip(range(5,12), [opening,opening_amt,ending,waste,nopurch,"無",unit]):
        ws.cell(row=r,column=c).value = v
    return r

def isolate_store(wb, store, servings, revenue):
    """One ingredient (I01) carries cost; other ingredients verified zero."""
    ws = wb["01_貼資料"]; rec = wb["02_配方"]
    for c in range(4,13): rec.cell(row=8,column=c).value = 0.2 if c == 4 else 0
    r = sales_row(ws, store, "D01")
    for c,v in zip(range(5,9), [servings,None,None,None]): ws.cell(row=r,column=c).value = v
    for dish in ("D02","D03"):
        r = sales_row(ws, store, dish)
        for c,v in zip(range(5,9), [0,None,None,None]): ws.cell(row=r,column=c).value = v
    units = ["L","kg","個","L","kg","L","個","kg","L"]
    for i in range(2,10):
        ing = f"I{i:02d}"
        set_inventory(ws, store, ing, 0,0,0,0,"是",units[i-1])
        clear_purchases(ws, store, ing)
    ws.cell(row=rev_row(ws,store),column=3).value = revenue

def scenario_acceptance(tmp):
    wb = load_workbook(SRC)
    isolate_store(wb, "ST01", None, 60000)
    ws = wb["01_貼資料"]
    r = sales_row(ws,"ST01","D01")
    for c,v in zip(range(5,9),[None,30,1000,"每百張訂單出杯數"]): ws.cell(row=r,column=c).value = v
    set_inventory(ws,"ST01","I01",20,1400,30,3,"否","L")
    clear_purchases(ws,"ST01","I01")
    r1 = add_purchase(ws,"T-ACC-1","ST01","I01","箱",4,40*65)
    ws.cell(row=r1,column=7).value = 10; ws.cell(row=r1,column=8).value = "L"  # 4 cases x 10 L = 40 L base quantity
    add_purchase(ws,"T-ACC-2","ST01","I01","L",40,40*85)
    v = recalc(wb,tmp,"acceptance")
    calc, store = v["03_計算"], v["05_門市成本"]
    r = calc_row(calc,"ST01","I01"); sr = store_row(store,"ST01")
    vals = {c: calc.cell(row=r,column=c).value for c in range(7,28)}
    check("acceptance theory qty 60", approx(vals[14],60), str(vals[14]))
    check("acceptance weighted avg 74 (not 75)", approx(vals[13],74), str(vals[13]))
    check("acceptance ending amount 2220", approx(vals[12],2220), str(vals[12]))
    check("acceptance theory/actual cost", approx(vals[16],4440) and approx(vals[17],5180), f"{vals[16]}/{vals[17]}")
    check("acceptance actual qty 70", approx(vals[15],70), str(vals[15]))
    check("acceptance total diff 10/740", approx(vals[18],10) and approx(vals[19],740), f"{vals[18]}/{vals[19]}")
    check("acceptance waste 222", approx(vals[21],222), str(vals[21]))
    check("acceptance after-waste 7/518/+11.67%", approx(vals[22],7) and approx(vals[23],518) and approx(vals[24],7/60,1e-9),
          f"{vals[22]}/{vals[23]}/{vals[24]}")
    check("acceptance cost rates 7.40/8.63",
          approx(store.cell(row=sr,column=9).value,0.074,1e-9) and approx(store.cell(row=sr,column=10).value,5180/60000,1e-9),
          f"{store.cell(row=sr,column=9).value}/{store.cell(row=sr,column=10).value}")

def scenario_edges(tmp):
    wb = load_workbook(SRC); ws = wb["01_貼資料"]
    for dish in ("D01","D02","D03"):
        r = sales_row(ws,"ST02",dish)
        for c,v in zip(range(5,9),[0,None,None,None]): ws.cell(row=r,column=c).value = v
    set_inventory(ws,"ST02","I01",0,0,0,0,"否","L"); clear_purchases(ws,"ST02","I01")
    add_purchase(ws,"T-EDGE-1","ST02","I01","L",28.12,281.2)
    set_inventory(ws,"ST02","I02",0,0,0,0,"是","kg"); clear_purchases(ws,"ST02","I02")
    r = inv_row(ws,"ST03","I02")
    for c in range(5,9): ws.cell(row=r,column=c).value = None
    set_inventory(ws,"ST03","I03",0,0,0,0,"是","個"); clear_purchases(ws,"ST03","I03")
    v = recalc(wb,tmp,"edges"); calc = v["03_計算"]
    r = calc_row(calc,"ST02","I01")
    check("theory0 actual28.12 no-theory status",
          calc.cell(row=r,column=25).value=="無理論用量，有實耗" and calc.cell(row=r,column=24).value is None
          and approx(calc.cell(row=r,column=15).value,28.12) and approx(calc.cell(row=r,column=17).value,281.2),
          f"{calc.cell(row=r,column=25).value} pct={calc.cell(row=r,column=24).value}")
    r = calc_row(calc,"ST02","I02")
    check("both zero no-consumption blank rate",
          calc.cell(row=r,column=25).value=="本期無耗用" and calc.cell(row=r,column=24).value is None,
          str(calc.cell(row=r,column=25).value))
    r = calc_row(calc,"ST03","I02")
    check("blank inventory pending, no false -100%",
          calc.cell(row=r,column=25).value in ("待補資料","待補報廢資料") and calc.cell(row=r,column=24).value is None
          and "待補庫存資料" in str(calc.cell(row=r,column=26).value),
          f"{calc.cell(row=r,column=25).value} {calc.cell(row=r,column=26).value}")
    r = calc_row(calc,"ST03","I03")
    check("explicit zeros true -100% alarm",
          approx(calc.cell(row=r,column=24).value,-1) and calc.cell(row=r,column=25).value=="異常",
          f"{calc.cell(row=r,column=24).value} {calc.cell(row=r,column=25).value}")

def scenario_missing(tmp):
    wb = load_workbook(SRC); ws = wb["01_貼資料"]
    for r in purchase_rows(ws,"ST04","I01"):
        ws.cell(row=r,column=9).value = None; ws.cell(row=r,column=10).value = None
    ws.cell(row=rev_row(ws,"ST05"),column=3).value = None
    ws.cell(row=rev_row(ws,"ST06"),column=3).value = 0
    r = inv_row(ws,"ST07","I01")
    for c in range(5,9): ws.cell(row=r,column=c).value = None
    ws.cell(row=inv_row(ws,"ST08","I01"),column=10).value = "有"
    ws.cell(row=inv_row(ws,"ST09","I01"),column=8).value = None
    r = sales_row(ws,"ST10","D01")
    for c,v in zip(range(5,9),[None,0.3,100,"訂單占比（可多份）"]): ws.cell(row=r,column=c).value = v
    v = recalc(wb,tmp,"missing"); calc, store, dash = v["03_計算"], v["05_門市成本"], v["04_儀表板"]
    r = calc_row(calc,"ST04","I01")
    check("missing price downgrades amounts only",
          calc.cell(row=r,column=13).value is None and calc.cell(row=r,column=16).value is None
          and calc.cell(row=r,column=17).value is None and isinstance(calc.cell(row=r,column=15).value,(int,float))
          and calc.cell(row=r,column=25).value in ("預估準確","誤差內","異常")
          and "缺價格" in str(calc.cell(row=r,column=26).value),
          f"status={calc.cell(row=r,column=25).value} data={calc.cell(row=r,column=26).value}")
    for code,label in [("ST05","缺營收"),("ST06","營收≤0")]:
        sr = store_row(store,code)
        check(f"{code} revenue rate blank reason, cost shows",
              store.cell(row=sr,column=10).value==label and isinstance(store.cell(row=sr,column=5).value,(int,float)),
              f"{store.cell(row=sr,column=5).value} {store.cell(row=sr,column=10).value}")
    sr = store_row(store,"ST07")
    check("missing ingredient known subtotal incomplete",
          "8/9，未完整" in str(store.cell(row=sr,column=5).value) and store.cell(row=sr,column=10).value=="未完整",
          f"{store.cell(row=sr,column=5).value} {store.cell(row=sr,column=10).value}")
    check("chart incomplete ingredient #N/A gap", dash["O4"].value=="#N/A", str(dash["O4"].value))
    check("dashboard missing cell labelled pending", dash.cell(row=11,column=2).value=="待補",
          str(dash.cell(row=11,column=2).value))
    r = calc_row(calc,"ST08","I01")
    check("unsupported transfer excluded from actual",
          calc.cell(row=r,column=15).value is None and "不支援調撥" in str(calc.cell(row=r,column=26).value),
          str(calc.cell(row=r,column=26).value))
    r = calc_row(calc,"ST09","I01")
    check("missing waste blocks after-waste only",
          isinstance(calc.cell(row=r,column=18).value,(int,float)) and calc.cell(row=r,column=22).value is None
          and calc.cell(row=r,column=25).value=="待補報廢資料",
          f"total={calc.cell(row=r,column=18).value} status={calc.cell(row=r,column=25).value}")
    r = calc_row(calc,"ST10","I01")
    check("order-share cannot restore servings",
          calc.cell(row=r,column=14).value is None and "理論資料待補" in str(calc.cell(row=r,column=26).value),
          str(calc.cell(row=r,column=26).value))

def scenario_thresholds(tmp):
    base = load_workbook(SRC, data_only=True)["03_計算"]
    targets = [("ST08",0.051,"異常"),("ST09",-0.051,"異常"),("ST10",0.049,"誤差內"),
               ("ST11",-0.049,"誤差內"),("ST12",0.02,"預估準確"),("ST13",0.021,"誤差內")]
    wb = load_workbook(SRC); ws = wb["01_貼資料"]
    for store,rate,_ in targets:
        br = calc_row(base,store,"I01")
        theory_qty, waste = base.cell(row=br,column=14).value, base.cell(row=br,column=20).value
        actual = theory_qty*(1+rate)+waste
        set_inventory(ws,store,"I01",0,0,0,waste,"否","L"); clear_purchases(ws,store,"I01")
        add_purchase(ws,f"T-TH-{store}",store,"I01","L",actual,actual*10)
    v = recalc(wb,tmp,"thresholds"); calc = v["03_計算"]
    for store,rate,expected in targets:
        r = calc_row(calc,store,"I01")
        check(f"threshold {store} {rate:+.1%}",
              approx(calc.cell(row=r,column=24).value,rate,1e-9) and calc.cell(row=r,column=25).value==expected,
              f"{calc.cell(row=r,column=24).value} {calc.cell(row=r,column=25).value}")

def scenario_chain(tmp):
    wb = load_workbook(SRC); ws = wb["01_貼資料"]
    isolate_store(wb,"ST01",15,100); isolate_store(wb,"ST02",7.5,200)
    for store in ("ST01","ST02"):
        qty = 3 if store=="ST01" else 1.5
        set_inventory(ws,store,"I01",0,0,0,0,"否","L"); clear_purchases(ws,store,"I01")
        add_purchase(ws,f"T-CH-{store}",store,"I01","L",qty,qty*10)
    for s in range(3,16):
        r = inv_row(ws,f"ST{s:02d}","I01")
        for c in range(5,9): ws.cell(row=r,column=c).value = None
    v = recalc(wb,tmp,"chain"); store = v["05_門市成本"]
    check("chain rate summed 45/300=15%",
          approx(store["C20"].value,300) and approx(store["E20"].value,45) and approx(store["J20"].value,0.15,1e-9)
          and store["K20"].value=="2/15 店完整",
          f"rev={store['C20'].value} actual={store['E20'].value} rate={store['J20'].value} {store['K20'].value}")

def scenario_shuffle_duplicate(tmp):
    base_wb = load_workbook(SRC, data_only=True); base = base_wb["03_計算"]
    baseline = {(base.cell(row=r,column=1).value,base.cell(row=r,column=4).value):
                tuple(base.cell(row=r,column=c).value for c in (14,15,16,17,24,25)) for r in range(5,140)}
    wb = load_workbook(SRC); ws = wb["01_貼資料"]; rng = random.Random(7)
    for rows,last in [((7,51),9),((73,207),11),((211,510),11)]:
        data = [[ws.cell(row=r,column=c).value for c in range(1,last+1)] for r in range(rows[0],rows[1]+1)
                if any(ws.cell(row=r,column=c).value is not None for c in range(1,last+1))]
        rng.shuffle(data)
        for idx,row in enumerate(data):
            for c,v in enumerate(row,1): ws.cell(row=rows[0]+idx,column=c).value = v
    v = recalc(wb,tmp,"shuffle"); calc = v["03_計算"]
    shuffled = {(calc.cell(row=r,column=1).value,calc.cell(row=r,column=4).value):
                tuple(calc.cell(row=r,column=c).value for c in (14,15,16,17,24,25)) for r in range(5,140)}
    same = all(
        (approx(shuffled[k][j],baseline[k][j],1e-7) if isinstance(baseline[k][j],(int,float)) else shuffled[k][j]==baseline[k][j])
        for k in baseline for j in range(6))
    check("shuffled paste order unchanged", same)

    wb = load_workbook(SRC); ws = wb["01_貼資料"]
    src = next(r for r in range(211,511) if ws.cell(row=r,column=1).value)
    store, ing = ws.cell(row=src,column=2).value, ws.cell(row=src,column=4).value
    br = calc_row(base,store,ing)
    before = (base.cell(row=br,column=8).value, base.cell(row=br,column=11).value)
    dup = add_purchase(ws,"PLACEHOLDER",store,ing,"L",0,0)
    for c in range(1,12): ws.cell(row=dup,column=c).value = ws.cell(row=src,column=c).value
    v = recalc(wb,tmp,"duplicate"); calc, inp = v["03_計算"], v["01_貼資料"]
    r = calc_row(calc,store,ing)
    check("duplicate purchase ID excluded and flagged",
          approx(calc.cell(row=r,column=8).value,before[0],1e-7)
          and approx(calc.cell(row=r,column=11).value,before[1],1e-7)
          and inp.cell(row=dup,column=12).value=="重複明細ID，不計入"
          and "重複進貨明細已排除" in str(calc.cell(row=r,column=26).value),
          f"{store}/{ing} before={before} after=({calc.cell(row=r,column=8).value},{calc.cell(row=r,column=11).value})")

def main():
    if not SRC.exists() or not RECALC.exists():
        print(f"FAIL missing workbook or recalc script: {SRC} {RECALC}"); return 1
    with tempfile.TemporaryDirectory() as tmp:
        scenario_acceptance(tmp); scenario_edges(tmp); scenario_missing(tmp)
        scenario_thresholds(tmp); scenario_chain(tmp); scenario_shuffle_duplicate(tmp)
    print(f"RESULT {'PASS' if not FAILURES else 'FAIL'} failures={FAILURES}")
    return 0 if not FAILURES else 1

if __name__ == "__main__":
    raise SystemExit(main())
