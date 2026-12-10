#!/usr/bin/env python3
"""Build synthetic 15-store ingredient-cost workbook (SPEC v0.6.0).

Assumed method only: monthly, NT$ ex-tax, ingredients only, no transfers.
01 keyed inputs + 02 recipe -> 03 calculation -> 04 dashboard / 05 summary.
All names and numbers are fictional sample data.
"""
from pathlib import Path
import random
from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Protection, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "store-ingredient-cost.xlsx"
PERIOD = "2026-11"
STORE_CODES = [f"ST{i:02d}" for i in range(1, 16)]
STORES = [f"門市{i:02d}" for i in range(1, 16)]
ING_CODES = [f"I{i:02d}" for i in range(1, 10)]
INGREDIENTS = [f"範例食材{i}" for i in range(1, 10)]
UNITS = ["L", "kg", "個", "L", "kg", "L", "個", "kg", "L"]
PRICES = [74, 120, 18, 45, 160, 38, 12, 95, 52]
DISH_CODES = ["D01", "D02", "D03"]
DISHES = ["範例菜品A", "範例菜品B", "範例菜品C"]
RECIPE = [[0.20,0.15,0.10,0.05,0.12,0.08,0.06,0.10,0.04],
          [0.10,0.05,0.20,0.15,0.08,0.12,0.04,0.06,0.10],
          [0.00,0.10,0.05,0.20,0.06,0.10,0.14,0.08,0.12]]
SALES = [[92+((s*17)%55), 74+((s*23)%48), 58+((s*19)%42)] for s in range(15)]
SALES[1][0] = 120; SALES[2] = [120,90,70]; SALES[3][1] = 90
AFTER = []
for s in range(15):
    row = []
    for i in range(9):
        k = (s*9+i) % 17
        row.append(0.09+(k%5)*0.02 if k in (0,7) else (-0.09 if k == 11 else -0.02+((s+i)%5)*0.01))
    AFTER.append(row)
AFTER[2][0] = 0.18

NAVY, TEAL, LIGHT_BLUE, YELLOW = "17365D", "0F766E", "DCE6F1", "FFF2CC"
GREEN_FILL, GREEN_FONT, RED_FILL, RED_FONT = "C6EFCE", "006100", "FFC7CE", "9C0006"
GREY_FILL, WHITE, DARK = "E5E7EB", "FFFFFF", "1F2937"
thin = Side(style="thin", color="B7C3D0")
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)
TITLE_FONT = Font(name="Microsoft JhengHei", size=16, bold=True, color=WHITE)
SECTION_FONT = Font(name="Microsoft JhengHei", size=12, bold=True, color=NAVY)
HEADER_FONT = Font(name="Microsoft JhengHei", size=10, bold=True, color=WHITE)
BODY_FONT = Font(name="Microsoft JhengHei", size=10, color=DARK)
SMALL_FONT = Font(name="Microsoft JhengHei", size=9, color="475569")
INPUT_FONT = Font(name="Microsoft JhengHei", size=10, color="1D4ED8")
TITLE_FILL = PatternFill("solid", fgColor=NAVY)
HEADER_FILL = PatternFill("solid", fgColor=TEAL)
SECTION_FILL = PatternFill("solid", fgColor=LIGHT_BLUE)
INPUT_FILL = PatternFill("solid", fgColor=YELLOW)
ALT_FILL = PatternFill("solid", fgColor="F8FAFC")
MONEY = QTY = '#,##0.00'
PCT = '+0.0%;-0.0%;0.0%'
SALES_ROWS, REV_ROWS, INV_ROWS, PUR_ROWS, CALC_ROWS = (7,51), (55,69), (73,207), (211,510), (5,139)

def title(ws, rng, text):
    ws.merge_cells(rng); c = ws[rng.split(":")[0]]
    c.value, c.font, c.fill = text, TITLE_FONT, TITLE_FILL
    c.alignment = Alignment(vertical="center"); ws.row_dimensions[c.row].height = 28

def section(ws, row, last, text):
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=last)
    c = ws.cell(row=row, column=1, value=text)
    c.font, c.fill, c.alignment = SECTION_FONT, SECTION_FILL, Alignment(vertical="center")
    ws.row_dimensions[row].height = 22

def headers(ws, row, values):
    for i, v in enumerate(values, 1):
        c = ws.cell(row=row, column=i, value=v)
        c.font, c.fill, c.border = HEADER_FONT, HEADER_FILL, BORDER
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws.row_dimensions[row].height = 34

def protect(ws):
    ws.protection.sheet = True; ws.protection.enable()
    ws.protection.formatCells = ws.protection.formatColumns = ws.protection.formatRows = False
    ws.protection.insertRows = ws.protection.deleteRows = True
    ws.protection.sort = ws.protection.autoFilter = False

def unlock(c): c.protection = Protection(locked=False)

def put_input(ws, row, col, value, fmt=None):
    c = ws.cell(row=row, column=col, value=value)
    c.font, c.fill, c.border = INPUT_FONT, INPUT_FILL, BORDER
    c.alignment = Alignment(horizontal="right" if isinstance(value,(int,float)) else "left", vertical="center")
    if fmt: c.number_format = fmt
    unlock(c); return c

def put_formula(ws, row, col, value, fmt=None, bold=False):
    c = ws.cell(row=row, column=col, value=value)
    c.font = Font(name="Microsoft JhengHei", size=10, bold=bold, color=DARK)
    c.border = BORDER
    c.alignment = Alignment(horizontal="right" if fmt else "left", vertical="center", wrap_text=True)
    if fmt: c.number_format = fmt
    c.protection = Protection(locked=True); return c

def theory(s,i): return sum(SALES[s][d]*RECIPE[d][i] for d in range(3))

def demo_rows():
    sales = []
    for s in range(15):
        for d in range(3):
            row = [STORE_CODES[s], PERIOD, DISH_CODES[d], DISHES[d], SALES[s][d], None, None, None, ""]
            if s == 1 and d == 0:
                row[4], row[5], row[6], row[7] = None, 30, 400, "每百張訂單出杯數"
            if s == 3 and d == 1:
                total = sum(SALES[s]); row[4], row[5], row[6], row[7] = None, SALES[s][d]/total, total, "銷售份數占比"
            sales.append(row)
    inventory, purchases, actual_cost, pid = [], [], [0.0]*15, 0
    for s in range(15):
        for i in range(9):
            t = theory(s,i); waste = round(t*0.01,4)
            actual = t*(1+AFTER[s][i]) + waste
            opening, ending = round(t*0.35,4), round(t*0.25,4)
            net_qty = round(actual-opening+ending,4)
            opening_amt, net_amt = round(opening*PRICES[i],2), round(net_qty*PRICES[i],2)
            avg = (opening_amt+net_amt)/(opening+net_qty)
            actual_cost[s] += actual*avg
            inventory.append([STORE_CODES[s],PERIOD,ING_CODES[i],INGREDIENTS[i],opening,opening_amt,ending,waste,"否","無",UNITS[i]])
            if i == 0 and s < 5:
                q1 = round(net_qty*0.4,4); q2 = round(net_qty-q1,4)
                a1 = round(q1*PRICES[i]*0.9,2); a2 = round(net_amt-a1,2)
                for q,a in ((q1,a1),(q2,a2)):
                    pid += 1; purchases.append([f"P{pid:04d}",STORE_CODES[s],PERIOD,ING_CODES[i],UNITS[i],q,1,UNITS[i],a,None,"無"])
            else:
                pid += 1; purchases.append([f"P{pid:04d}",STORE_CODES[s],PERIOD,ING_CODES[i],UNITS[i],net_qty,1,UNITS[i],net_amt,None,"無"])
    revenue = [[STORE_CODES[s],PERIOD,round(actual_cost[s]/(0.28+(s%5)*0.015),2)] for s in range(15)]
    rng = random.Random(42)
    for rows in (sales, inventory, purchases): rng.shuffle(rows)
    return sales, revenue, inventory, purchases

def build():
    wb = Workbook()
    wb.properties.title = "15間門市食材成本 MVP"; wb.properties.creator = "AIArchLab"
    wb.properties.description = "Synthetic formula-driven Excel sample (SPEC v0.6.0); assumed method only."
    ws_in = wb.active; ws_in.title = "01_貼資料"
    ws_rec = wb.create_sheet("02_配方"); ws_calc = wb.create_sheet("03_計算")
    ws_dash = wb.create_sheet("04_儀表板"); ws_store = wb.create_sheet("05_門市成本")
    for ws,color in [(ws_in,"F59E0B"),(ws_rec,TEAL),(ws_calc,"64748B"),(ws_dash,NAVY),(ws_store,"7C3AED")]:
        ws.sheet_properties.tabColor = color; ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.page_setup.orientation = "landscape"
    sales, revenue, inventory, purchases = demo_rows()

    title(ws_in,"A1:P1","01_貼資料｜以門市代碼＋期間＋品項／食材代碼對資料（貼上順序不影響結果）")
    ws_in.merge_cells("A2:P2"); ws_in["A2"] = "黃色格為輸入。月結、台幣未稅、只算食材；demo 不含跨店調撥／中央廚房。實際份數優先；無份數才用點餐率×母數還原。報廢無發生請明填 0；無進貨須明填確認，不以缺列推定。"
    ws_in["A2"].font = SMALL_FONT
    ws_in.merge_cells("A3:P3"); ws_in["A3"] = "合成示範資料，非業主真實成本。進貨不是耗用；已記錄報廢已含在盤點差中，實際成本不重複扣加。"
    ws_in["A3"].font = SMALL_FONT
    section(ws_in,5,12,"A. 銷售份數／點餐率（每門市×期間×品項一列）")
    headers(ws_in,6,["門市代碼","期間","品項代碼","品項","實際份數","點餐率","母數","母數種類","備註","有效份數","檢核","鍵"])
    r0,r1 = SALES_ROWS
    for idx,row in enumerate(sales):
        r = r0+idx
        for c,v in enumerate(row,1): put_input(ws_in,r,c,v,QTY if c in (5,6,7) else None)
        put_formula(ws_in,r,10,f'=IF(OR(A{r}="",B{r}="",C{r}=""),"",IF(ISNUMBER(E{r}),IF(E{r}>=0,E{r},""),IF(AND(ISNUMBER(F{r}),ISNUMBER(G{r}),F{r}>=0,G{r}>=0,H{r}="每百張訂單出杯數"),F{r}/100*G{r},IF(AND(ISNUMBER(F{r}),ISNUMBER(G{r}),F{r}>=0,G{r}>=0,H{r}="銷售份數占比"),F{r}*G{r},""))))',QTY)
        put_formula(ws_in,r,11,f'=IF(AND(A{r}="",B{r}="",C{r}=""),"",IF(COUNTIF($L${r0}:$L${r1},L{r})>1,"重複鍵",IF(AND(ISNUMBER(E{r}),E{r}<0),"份數為負",IF(ISNUMBER(J{r}),IF(ISNUMBER(E{r}),"實際份數","點餐率還原"),IF(H{r}="訂單占比（可多份）","訂單占比不能還原份數","待補份數／點餐率")))))')
        put_formula(ws_in,r,12,f'=IF(OR(A{r}="",B{r}="",C{r}=""),"",A{r}&"|"&B{r}&"|"&C{r})')
    section(ws_in,53,5,"B. 門市淨銷售額（未稅；扣折扣退款，外送抽成不扣）")
    headers(ws_in,54,["門市代碼","期間","淨銷售額（NT$）","檢核","鍵"])
    r0,r1 = REV_ROWS
    for idx,row in enumerate(revenue):
        r = r0+idx
        for c,v in enumerate(row,1): put_input(ws_in,r,c,v,MONEY if c==3 else None)
        put_formula(ws_in,r,4,f'=IF(AND(A{r}="",B{r}=""),"",IF(COUNTIF($E${r0}:$E${r1},E{r})>1,"重複鍵",IF(NOT(ISNUMBER(C{r})),"缺營收",IF(C{r}<=0,"營收≤0","完整"))))')
        put_formula(ws_in,r,5,f'=IF(OR(A{r}="",B{r}=""),"",A{r}&"|"&B{r})')
    section(ws_in,71,13,"C. 庫存（每門市×期間×食材一列；報廢無發生明填 0）")
    headers(ws_in,72,["門市代碼","期間","食材代碼","食材","期初量","期初金額","期末量","報廢量","無進貨確認","調撥","單位","檢核","鍵"])
    r0,r1 = INV_ROWS
    for idx,row in enumerate(inventory):
        r = r0+idx
        for c,v in enumerate(row,1): put_input(ws_in,r,c,v,QTY if c in (5,7,8) else (MONEY if c==6 else None))
        put_formula(ws_in,r,12,f'=IF(AND(A{r}="",B{r}="",C{r}=""),"",IF(COUNTIF($M${r0}:$M${r1},M{r})>1,"重複鍵",IF(OR(NOT(ISNUMBER(E{r})),NOT(ISNUMBER(G{r}))),"待補庫存資料",IF(NOT(ISNUMBER(H{r})),"待補報廢資料",IF(J{r}="有","不支援調撥","完整")))))')
        put_formula(ws_in,r,13,f'=IF(OR(A{r}="",B{r}="",C{r}=""),"",A{r}&"|"&B{r}&"|"&C{r})')
    section(ws_in,209,16,"D. 採購明細（每批一列；明細ID去重，退貨以負數量／負金額表示）")
    headers(ws_in,210,["明細ID","門市代碼","期間","食材代碼","採購單位","採購數量","換算量","基礎單位","未稅淨金額","採購單價","調撥","檢核","基礎數量","有效金額","計入","鍵"])
    r0,r1 = PUR_ROWS
    for r in range(r0,r1+1):
        row = purchases[r-r0] if r-r0 < len(purchases) else [None]*11
        for c,v in enumerate(row,1): put_input(ws_in,r,c,v,QTY if c in (6,7) else (MONEY if c in (9,10) else None))
        put_formula(ws_in,r,16,f'=IF(OR(B{r}="",C{r}="",D{r}=""),"",B{r}&"|"&C{r}&"|"&D{r})')
        put_formula(ws_in,r,15,f'=IF(AND(A{r}<>"",COUNTIF($A${r0}:A{r},A{r})=1,B{r}<>"",C{r}<>"",D{r}<>"",ISNUMBER(F{r}),ISNUMBER(G{r}),G{r}>0,H{r}<>"",K{r}="無",IF(COUNTIF(\'02_配方\'!$D$6:$L$6,D{r})=1,H{r}=INDEX(\'02_配方\'!$D$11:$L$11,MATCH(D{r},\'02_配方\'!$D$6:$L$6,0)),FALSE)),"計入","")')
        put_formula(ws_in,r,13,f'=IF(O{r}="計入",F{r}*G{r},"")',QTY)
        put_formula(ws_in,r,14,f'=IF(O{r}<>"計入","",IF(ISNUMBER(I{r}),I{r},IF(ISNUMBER(J{r}),F{r}*J{r},"")))',MONEY)
        put_formula(ws_in,r,12,f'=IF(A{r}="","",IF(COUNTIF($A${r0}:A{r},A{r})>1,"重複明細ID，不計入",IF(K{r}="有","不支援調撥，不計入",IF(O{r}<>"計入","資料待補／單位不一致，不計入",IF(NOT(ISNUMBER(N{r})),"缺金額／單價","計入")))))')
    for col,w in zip("ABCDEFGHIJKLMNOP",[16,12,14,16,14,14,14,20,14,14,12,26,14,14,10,22]):
        ws_in.column_dimensions[col].width = w
    ws_in.freeze_panes = "A7"; protect(ws_in)

    title(ws_rec,"A1:L1","02_配方｜標準用量（每份）與固定基礎單位")
    ws_rec.merge_cells("A2:L2"); ws_rec["A2"] = "黃色格可調整。食譜不用某食材請明填 0；空白代表未填，不當 0。規格與單位須一致，不猜 g/mL 轉換。"
    ws_rec["A2"].font = SMALL_FONT
    ws_rec["A3"],ws_rec["A4"],ws_rec["A5"] = "預估準確門檻","異常門檻","門檻檢核（1=有效）"
    for r,v in ((3,0.02),(4,0.05)): put_input(ws_rec,r,2,v,'0.0%')
    put_formula(ws_rec,5,2,'=--AND(ISNUMBER(B3),ISNUMBER(B4),B3>=0,B4>=B3)','0')
    ws_rec.merge_cells("C3:L3"); ws_rec["C3"] = "示範門檻 2%／5%，不是業界基準；須符合 0 ≤ 準確門檻 ≤ 異常門檻。"
    ws_rec["C3"].font = SMALL_FONT
    headers(ws_rec,7,["品項代碼","品項","每份標準用量"]+INGREDIENTS)
    ws_rec.cell(row=6,column=1,value="食材代碼").font = BODY_FONT
    for i,code in enumerate(ING_CODES):
        c = ws_rec.cell(row=6,column=4+i,value=code); c.font,c.border = BODY_FONT,BORDER; c.alignment = Alignment(horizontal="center")
    for d in range(3):
        r = 8+d
        ws_rec.cell(row=r,column=1,value=DISH_CODES[d]).font = BODY_FONT
        ws_rec.cell(row=r,column=2,value=DISHES[d]).font = BODY_FONT
        ws_rec.cell(row=r,column=3,value="每份").font = SMALL_FONT
        for i in range(9): put_input(ws_rec,r,4+i,RECIPE[d][i],'0.0000')
    ws_rec.cell(row=11,column=1,value="基礎單位").font = BODY_FONT
    for i,u in enumerate(UNITS):
        c = ws_rec.cell(row=11,column=4+i,value=u); c.font,c.border = BODY_FONT,BORDER; c.alignment = Alignment(horizontal="center")
    ws_rec.column_dimensions["A"].width = 16; ws_rec.column_dimensions["B"].width = 18; ws_rec.column_dimensions["C"].width = 16
    for col in range(4,13): ws_rec.column_dimensions[get_column_letter(col)].width = 13
    protect(ws_rec)

    title(ws_calc,"A1:AA1","03_計算｜門市 × 食材（135列，公式鎖定）")
    ws_calc.merge_cells("A2:AA2"); ws_calc["A2"] = "實際耗用＝期初量＋淨進貨量−期末量；加權平均單價＝（期初金額＋淨進貨金額）÷（期初量＋淨進貨量）。紅綠以扣已記錄報廢後差異率判定；總差異與報廢另列。"
    ws_calc["A2"].font = SMALL_FONT
    headers(ws_calc,4,["門市代碼","門市","期間","食材代碼","食材","單位","期初量","淨進貨量","期末量","期初金額","淨進貨金額","期末金額","加權平均單價","理論量","實際總耗用量","理論成本","實際成本","總差異量","總差異金額","報廢量","報廢金額","扣報廢後差異量","扣報廢後差異金額","扣報廢後差異率","異常狀態","資料狀態","一句話故事"])
    for i,name in enumerate(["鍵","庫存列數","期初量查","期初金額查","期末量查","報廢量查","無進貨確認查","庫存調撥查","單位查","進貨列數","進貨量合計","進貨金額列數","進貨金額合計","調撥列數","重複明細列數","有效份數D01","有效份數D02","有效份數D03","理論有效","實際基礎有效","報廢有效","價格有效"]):
        ws_calc.cell(row=4,column=28+i,value=name).font = SMALL_FONT
    inv0,inv1 = INV_ROWS; pur0,pur1 = PUR_ROWS; sal0,sal1 = SALES_ROWS
    def lookup(col,r):
        rng = f"'01_貼資料'!${col}${inv0}:${col}${inv1}"; krng = f"'01_貼資料'!$M${inv0}:$M${inv1}"
        return f'=IF($AC{r}<>1,"",IF(INDEX({rng},MATCH($AB{r},{krng},0))="","",INDEX({rng},MATCH($AB{r},{krng},0))))'
    for s in range(15):
        for i in range(9):
            r = 5+s*9+i; rec = get_column_letter(4+i)
            for c,v in enumerate([STORE_CODES[s],STORES[s],PERIOD,ING_CODES[i],INGREDIENTS[i],UNITS[i]],1):
                cell = ws_calc.cell(row=r,column=c,value=v); cell.font,cell.border = BODY_FONT,BORDER
                cell.protection = Protection(locked=True)
                if s%2: cell.fill = ALT_FILL
            put_formula(ws_calc,r,28,f'=$A{r}&"|"&$C{r}&"|"&$D{r}')
            put_formula(ws_calc,r,29,f"=COUNTIF('01_貼資料'!$M${inv0}:$M${inv1},$AB{r})",'0')
            for col,src in [(30,'E'),(31,'F'),(32,'G'),(33,'H'),(34,'I'),(35,'J'),(36,'K')]:
                put_formula(ws_calc,r,col,lookup(src,r))
            put_formula(ws_calc,r,37,f"=COUNTIFS('01_貼資料'!$P${pur0}:$P${pur1},$AB{r},'01_貼資料'!$O${pur0}:$O${pur1},\"計入\")",'0')
            put_formula(ws_calc,r,38,f"=IF($AK{r}=0,\"\",SUMIFS('01_貼資料'!$M${pur0}:$M${pur1},'01_貼資料'!$P${pur0}:$P${pur1},$AB{r},'01_貼資料'!$O${pur0}:$O${pur1},\"計入\"))",QTY)
            put_formula(ws_calc,r,39,f"=SUMPRODUCT(('01_貼資料'!$P${pur0}:$P${pur1}=$AB{r})*('01_貼資料'!$O${pur0}:$O${pur1}=\"計入\")*ISNUMBER('01_貼資料'!$N${pur0}:$N${pur1}))",'0')
            put_formula(ws_calc,r,40,f"=IF($AM{r}=0,\"\",SUMIFS('01_貼資料'!$N${pur0}:$N${pur1},'01_貼資料'!$P${pur0}:$P${pur1},$AB{r},'01_貼資料'!$O${pur0}:$O${pur1},\"計入\"))",MONEY)
            put_formula(ws_calc,r,41,f"=SUMPRODUCT(('01_貼資料'!$P${pur0}:$P${pur1}=$AB{r})*('01_貼資料'!$K${pur0}:$K${pur1}=\"有\")*('01_貼資料'!$A${pur0}:$A${pur1}<>\"\"))",'0')
            put_formula(ws_calc,r,42,f"=SUMPRODUCT(('01_貼資料'!$P${pur0}:$P${pur1}=$AB{r})*('01_貼資料'!$L${pur0}:$L${pur1}=\"重複明細ID，不計入\"))",'0')
            for d in range(3):
                key = f'$A{r}&"|"&$C{r}&"|{DISH_CODES[d]}"'
                rng = f"'01_貼資料'!$J${sal0}:$J${sal1}"; krng = f"'01_貼資料'!$L${sal0}:$L${sal1}"
                put_formula(ws_calc,r,43+d,f'=IF(COUNTIF({krng},{key})<>1,"",IF(INDEX({rng},MATCH({key},{krng},0))="","",INDEX({rng},MATCH({key},{krng},0))))',QTY)
            put_formula(ws_calc,r,46,f"=--AND(ISNUMBER($AQ{r}),ISNUMBER($AR{r}),ISNUMBER($AS{r}),ISNUMBER('02_配方'!{rec}$8),ISNUMBER('02_配方'!{rec}$9),ISNUMBER('02_配方'!{rec}$10),'02_配方'!{rec}$8>=0,'02_配方'!{rec}$9>=0,'02_配方'!{rec}$10>=0)",'0')
            put_formula(ws_calc,r,47,f'=--AND($AC{r}=1,ISNUMBER($AD{r}),ISNUMBER($AF{r}),$AD{r}>=0,$AF{r}>=0,$AJ{r}=$F{r},$AI{r}="無",$AO{r}=0,OR($AK{r}>0,$AH{r}="是"),NOT(AND($AK{r}>0,$AH{r}="是")))','0')
            put_formula(ws_calc,r,48,f"=--AND(ISNUMBER($AG{r}),$AG{r}>=0,ISNUMBER($O{r}),$O{r}>=0,$AG{r}<=$O{r})",'0')
            put_formula(ws_calc,r,49,f'=--AND(ISNUMBER($AE{r}),OR(AND($AK{r}=0,$AH{r}="是"),AND($AK{r}>0,$AM{r}=$AK{r})),ISNUMBER($AD{r}),ISNUMBER($H{r}),($AD{r}+$H{r})>0)','0')
            formulas = {
                7:(f'=$AD{r}',QTY), 8:(f'=IF(OR($AK{r}>0,$AH{r}="是"),IF($AK{r}>0,$AL{r},0),"")',QTY), 9:(f'=$AF{r}',QTY),
                10:(f'=$AE{r}',MONEY), 11:(f'=IF(OR(AND($AK{r}=0,$AH{r}="是"),AND($AK{r}>0,$AM{r}=$AK{r})),IF($AK{r}>0,$AN{r},0),"")',MONEY),
                12:(f'=IF(NOT(ISNUMBER($AF{r})),"",IF($AF{r}=0,0,IF(ISNUMBER($M{r}),$AF{r}*$M{r},"")))',MONEY),
                13:(f'=IF($AW{r}=1,($AE{r}+IF($AK{r}>0,$AN{r},0))/($AD{r}+$H{r}),"")',MONEY),
                14:(f"=IF($AT{r}=1,$AQ{r}*'02_配方'!{rec}$8+$AR{r}*'02_配方'!{rec}$9+$AS{r}*'02_配方'!{rec}$10,\"\")",QTY),
                15:(f'=IF($AU{r}=1,$AD{r}+$H{r}-$AF{r},"")',QTY),
                16:(f'=IF(NOT(ISNUMBER($N{r})),"",IF($N{r}=0,0,IF(ISNUMBER($M{r}),$N{r}*$M{r},"")))',MONEY),
                17:(f'=IF(NOT(ISNUMBER($O{r})),"",IF($O{r}=0,0,IF(AND(ISNUMBER($J{r}),ISNUMBER($K{r}),ISNUMBER($L{r})),$J{r}+$K{r}-$L{r},"")))',MONEY),
                18:(f'=IF(AND(ISNUMBER($N{r}),ISNUMBER($O{r}),$O{r}>=0),$O{r}-$N{r},"")',QTY),
                19:(f'=IF(NOT(ISNUMBER($R{r})),"",IF($R{r}=0,0,IF(AND(ISNUMBER($P{r}),ISNUMBER($Q{r})),$Q{r}-$P{r},"")))',MONEY),
                20:(f'=$AG{r}',QTY), 21:(f'=IF(NOT(ISNUMBER($AG{r})),"",IF($AG{r}=0,0,IF(ISNUMBER($M{r}),$AG{r}*$M{r},"")))',MONEY),
                22:(f'=IF(AND(ISNUMBER($R{r}),$AV{r}=1),$R{r}-$AG{r},"")',QTY),
                23:(f'=IF(NOT(ISNUMBER($V{r})),"",IF($V{r}=0,0,IF(ISNUMBER($M{r}),$V{r}*$M{r},"")))',MONEY),
                24:(f"=IF(AND($AT{r}=1,$AU{r}=1,$AV{r}=1,$N{r}>0,'02_配方'!$B$5=1),$V{r}/$N{r},\"\")",PCT),
                25:(f'=IF(\'02_配方\'!$B$5<>1,"資料錯誤",IF(OR($AT{r}<>1,$AU{r}<>1),"待補資料",IF($O{r}<0,"資料錯誤",IF($AV{r}<>1,IF(ISNUMBER($AG{r}),"資料錯誤","待補報廢資料"),IF(AND($N{r}=0,$O{r}=0),"本期無耗用",IF($N{r}=0,"無理論用量，有實耗",IF(ABS($X{r})<=\'02_配方\'!$B$3,"預估準確",IF(ABS($X{r})<=\'02_配方\'!$B$4,"誤差內","異常"))))))))',None),
                26:(f'=IF(AND($AC{r}=1,$AT{r}=1,$AU{r}=1,$AV{r}=1,$AP{r}=0,OR(ISNUMBER($M{r}),AND($N{r}=0,$O{r}=0))),"完整",IF(OR($AC{r}=0,AND($AC{r}=1,OR(NOT(ISNUMBER($AD{r})),NOT(ISNUMBER($AF{r}))))),"待補庫存資料；","")&IF($AC{r}>1,"重複庫存鍵；","")&IF(AND($AC{r}=1,$AJ{r}<>$F{r}),"單位不一致；","")&IF(OR($AI{r}="有",$AO{r}>0),"不支援調撥；","")&IF(AND($AK{r}=0,$AH{r}<>"是"),"待確認進貨；","")&IF(AND($AK{r}>0,$AH{r}="是"),"已確認無進貨但有明細；","")&IF($AT{r}<>1,"理論資料待補；","")&IF(NOT(ISNUMBER($AG{r})),"待補報廢資料；","")&IF(AND(ISNUMBER($AG{r}),ISNUMBER($O{r}),$AG{r}>$O{r}),"報廢大於實耗；","")&IF(AND(ISNUMBER($O{r}),$O{r}<0),"實耗為負；","")&IF(AND(NOT(ISNUMBER($M{r})),OR(AND(ISNUMBER($N{r}),$N{r}<>0),AND(ISNUMBER($O{r}),$O{r}<>0))),"缺價格，金額待補；","")&IF($AP{r}>0,"重複進貨明細已排除；",""))',None),
                27:(f'=IF($Y{r}="異常",IF($X{r}>0,$B{r}&"，"&$E{r}&"，扣已記報廢後多耗 "&TEXT($X{r},"0%")&"，先查份量、未記報廢、盤點。",$B{r}&"，"&$E{r}&"，扣已記報廢後少耗 "&TEXT(ABS($X{r}),"0%")&"，先查份量、進貨漏記、盤點。"),IF($Y{r}="無理論用量，有實耗",$B{r}&"，"&$E{r}&"，理論量 0、實耗 "&TEXT($O{r},"0.00")&$F{r}&"，先查配方、銷售、盤點。",IF($Y{r}="本期無耗用",$B{r}&"，"&$E{r}&"，本期無耗用。",IF(OR($Y{r}="預估準確",$Y{r}="誤差內"),$B{r}&"，"&$E{r}&"，扣已記報廢後差異 "&TEXT($X{r},"+0%;-0%;0%")&"，在門檻內。",$B{r}&"，"&$E{r}&"，資料待補／錯誤："&$Z{r}))))',None),
            }
            for col,(formula,fmt) in formulas.items():
                c = put_formula(ws_calc,r,col,formula,fmt)
                if s%2: c.fill = ALT_FILL
                if col in (25,26,27):
                    c.alignment = Alignment(vertical="center",wrap_text=True,horizontal="center" if col==25 else "left")
            ws_calc.row_dimensions[r].height = 30
    for idx,w in enumerate([11,11,10,11,13,8]+[13]*18+[18,30,58],1):
        ws_calc.column_dimensions[get_column_letter(idx)].width = w
    for col in range(28,50):
        ws_calc.column_dimensions[get_column_letter(col)].hidden = True
        ws_calc.column_dimensions[get_column_letter(col)].width = 2
    ws_calc.freeze_panes = "G5"; ws_calc.auto_filter.ref = "A4:AA139"; ws_calc.print_title_rows = '1:4'
    protect(ws_calc)

    title(ws_store,"A1:N1","05_門市成本｜15店彙總（完整性優先，不以已知小計冒充總額）")
    ws_store.merge_cells("A2:N2"); ws_store["A2"] = "成本率＝成本÷同店同期間未稅淨銷售額；整體率＝完整店成本合計÷完整店營收合計，不平均各店百分比。有缺列只顯示已知小計（x/9，未完整）。"
    ws_store["A2"].font = SMALL_FONT
    headers(ws_store,4,["門市代碼","門市","淨銷售額","理論成本","實際成本","總差異金額","報廢成本","扣報廢後差異金額","理論成本率","實際成本率","完整性","異常數","無理論基準數","待補／錯誤數"])
    rev0,rev1 = REV_ROWS
    for s in range(15):
        r = 5+s; cr0,cr1 = 5+s*9,13+s*9
        ws_store.cell(row=r,column=1,value=STORE_CODES[s]).font = BODY_FONT
        ws_store.cell(row=r,column=2,value=STORES[s]).font = BODY_FONT
        key = f'$A{r}&"|{PERIOD}"'; rng = f"'01_貼資料'!$C${rev0}:$C${rev1}"; krng = f"'01_貼資料'!$E${rev0}:$E${rev1}"
        put_formula(ws_store,r,3,f'=IF(COUNTIF({krng},{key})<>1,"",IF(INDEX({rng},MATCH({key},{krng},0))="","",INDEX({rng},MATCH({key},{krng},0))))',MONEY)
        for hcol,ccol in [(15,'P'),(17,'Q'),(19,'S'),(21,'U'),(23,'W')]:
            put_formula(ws_store,r,hcol,f"=SUM('03_計算'!{ccol}{cr0}:{ccol}{cr1})",MONEY)
            put_formula(ws_store,r,hcol+1,f"=COUNT('03_計算'!{ccol}{cr0}:{ccol}{cr1})",'0')
        put_formula(ws_store,r,25,f'=IF(AND($P{r}=9,$R{r}=9,ISNUMBER($C{r}),$C{r}>0),1,0)','0')
        for dcol,hcol in [(4,15),(5,17),(6,19),(7,21),(8,23)]:
            hl,cl = get_column_letter(hcol),get_column_letter(hcol+1)
            put_formula(ws_store,r,dcol,f'=IF({cl}{r}=9,{hl}{r},TEXT({hl}{r},"#,##0.00")&"（"&{cl}{r}&"/9，未完整）")',MONEY)
        put_formula(ws_store,r,9,f'=IF(NOT(ISNUMBER($C{r})),"缺營收",IF($C{r}<=0,"營收≤0",IF($P{r}<>9,"未完整",$O{r}/$C{r})))','0.00%')
        put_formula(ws_store,r,10,f'=IF(NOT(ISNUMBER($C{r})),"缺營收",IF($C{r}<=0,"營收≤0",IF($R{r}<>9,"未完整",$Q{r}/$C{r})))','0.00%')
        put_formula(ws_store,r,11,f'="理論"&$P{r}&"/9；實際"&$R{r}&"/9"')
        put_formula(ws_store,r,12,f'=COUNTIF(\'03_計算\'!$Y${cr0}:$Y${cr1},"異常")','0')
        put_formula(ws_store,r,13,f'=COUNTIF(\'03_計算\'!$Y${cr0}:$Y${cr1},"無理論用量，有實耗")','0')
        put_formula(ws_store,r,14,f'=COUNTIF(\'03_計算\'!$Y${cr0}:$Y${cr1},"待補資料")+COUNTIF(\'03_計算\'!$Y${cr0}:$Y${cr1},"待補報廢資料")+COUNTIF(\'03_計算\'!$Y${cr0}:$Y${cr1},"資料錯誤")','0')
        for c in range(1,15):
            cell = ws_store.cell(row=r,column=c); cell.border = BORDER; cell.protection = Protection(locked=True)
            if s%2: cell.fill = ALT_FILL
    r = 20
    ws_store.cell(row=r,column=1,value="完整店小計").font = Font(name="Microsoft JhengHei",size=10,bold=True,color=NAVY)
    ws_store.cell(row=r,column=2,value="（非完整15店時不稱總體）").font = SMALL_FONT
    put_formula(ws_store,r,3,'=SUMPRODUCT($Y$5:$Y$19,$C$5:$C$19)',MONEY,True)
    for dcol,hcol in [(4,'O'),(5,'Q'),(6,'S'),(7,'U'),(8,'W')]:
        put_formula(ws_store,r,dcol,f'=SUMPRODUCT($Y$5:$Y$19,${hcol}$5:${hcol}$19)',MONEY,True)
    put_formula(ws_store,r,9,'=IF($C$20>0,$D$20/$C$20,"")','0.00%',True)
    put_formula(ws_store,r,10,'=IF($C$20>0,$E$20/$C$20,"")','0.00%',True)
    put_formula(ws_store,r,11,'=SUM($Y$5:$Y$19)&"/15 店完整"')
    for col in (12,13,14):
        letter = get_column_letter(col); put_formula(ws_store,r,col,f'=SUM({letter}$5:{letter}$19)','0',True)
    for c in range(1,15):
        ws_store.cell(row=r,column=c).border = BORDER; ws_store.cell(row=r,column=c).fill = SECTION_FILL
    for idx,w in enumerate([11,20,15,20,20,20,20,22,13,13,20,10,14,14],1):
        ws_store.column_dimensions[get_column_letter(idx)].width = w
    for col in range(15,26):
        ws_store.column_dimensions[get_column_letter(col)].hidden = True
        ws_store.column_dimensions[get_column_letter(col)].width = 2
    ws_store.freeze_panes = "C5"; ws_store.print_area = "A1:N20"; protect(ws_store)

    title(ws_dash,"A1:K1","04_儀表板｜15間門市食材成本（扣已記錄報廢後差異率）")
    ws_dash.merge_cells("A2:K2"); ws_dash["A2"] = "紅色＝異常（絕對值高於異常門檻）；綠色＝門檻內；灰色＝無資料／待補。有效 0% 與無資料不同色。"
    ws_dash["A2"].font = SMALL_FONT
    section(ws_dash,3,11,"門市 × 食材差異率與各店實際成本")
    headers(ws_dash,4,["門市"]+INGREDIENTS+["實際成本"])
    for s in range(15):
        r = 5+s
        ws_dash.cell(row=r,column=1,value=STORES[s]).font = BODY_FONT
        ws_dash.cell(row=r,column=1).border = BORDER
        for i in range(9):
            cr = 5+s*9+i
            put_formula(ws_dash,r,2+i,f'=IF(ISNUMBER(\'03_計算\'!$X${cr}),\'03_計算\'!$X${cr},IF(\'03_計算\'!$Y${cr}="無理論用量，有實耗","無理論",IF(\'03_計算\'!$Y${cr}="本期無耗用","無耗用",IF(\'03_計算\'!$Y${cr}="資料錯誤","錯誤","待補"))))',PCT)
        put_formula(ws_dash,r,11,f"='05_門市成本'!E{r}",MONEY)
    for formula,fill,font in [
        ("AND(ISNUMBER(B5),ABS(B5)>'02_配方'!$B$4)",RED_FILL,Font(name="Microsoft JhengHei",color=RED_FONT,bold=True)),
        ("AND(ISNUMBER(B5),ABS(B5)<='02_配方'!$B$4)",GREEN_FILL,Font(name="Microsoft JhengHei",color=GREEN_FONT)),
        ('B5="無理論"',RED_FILL,Font(name="Microsoft JhengHei",color=RED_FONT,bold=True)),
        ('OR(B5="待補",B5="錯誤",B5="無耗用")',GREY_FILL,Font(name="Microsoft JhengHei",color="64748B"))]:
        ws_dash.conditional_formatting.add("B5:J19",FormulaRule(formula=[formula],fill=PatternFill("solid",fgColor=fill),font=font))
    ws_dash.merge_cells("A20:K20")
    put_formula(ws_dash,20,1,'=COUNTIF(\'03_計算\'!$Y$5:$Y$139,"異常")&" 項異常、"&COUNTIF(\'03_計算\'!$Y$5:$Y$139,"無理論用量，有實耗")&" 項無理論基準、"&(COUNTIF(\'03_計算\'!$Y$5:$Y$139,"待補資料")+COUNTIF(\'03_計算\'!$Y$5:$Y$139,"待補報廢資料")+COUNTIF(\'03_計算\'!$Y$5:$Y$139,"資料錯誤"))&" 項待補／錯誤（共135項）。異常是排查訊號，不是損失結論。"')
    ws_dash["A20"].font = Font(name="Microsoft JhengHei",size=11,bold=True,color=NAVY)
    ws_dash["A21"] = "選店代碼"; ws_dash["A21"].font = Font(name="Microsoft JhengHei",size=10,bold=True,color=NAVY)
    put_input(ws_dash,21,2,"ST03")
    dv_store = DataValidation(type="list",formula1='"'+",".join(STORE_CODES)+'"',allow_blank=False)
    ws_dash.add_data_validation(dv_store); dv_store.add(ws_dash["B21"])
    ws_dash.merge_cells("A22:K22")
    put_formula(ws_dash,22,1,'=IF(COUNTIF(\'05_門市成本\'!$A$5:$A$19,$B$21)<>1,"選店代碼不存在",INDEX(\'05_門市成本\'!$B$5:$B$19,MATCH($B$21,\'05_門市成本\'!$A$5:$A$19,0))&"｜營收 "&TEXT(INDEX(\'05_門市成本\'!$C$5:$C$19,MATCH($B$21,\'05_門市成本\'!$A$5:$A$19,0)),"#,##0")&"｜理論成本 "&TEXT(INDEX(\'05_門市成本\'!$D$5:$D$19,MATCH($B$21,\'05_門市成本\'!$A$5:$A$19,0)),"#,##0.00")&"｜實際成本 "&TEXT(INDEX(\'05_門市成本\'!$E$5:$E$19,MATCH($B$21,\'05_門市成本\'!$A$5:$A$19,0)),"#,##0.00")&"｜實際成本率 "&TEXT(INDEX(\'05_門市成本\'!$J$5:$J$19,MATCH($B$21,\'05_門市成本\'!$A$5:$A$19,0)),"0.00%")&"｜"&INDEX(\'05_門市成本\'!$K$5:$K$19,MATCH($B$21,\'05_門市成本\'!$A$5:$A$19,0)))')
    ws_dash["M3"],ws_dash["N3"],ws_dash["O3"] = "食材","理論成本","實際成本"
    for i in range(9):
        r = 4+i; ws_dash.cell(row=r,column=13,value=INGREDIENTS[i])
        for col,ccol in [(14,'P'),(15,'Q')]:
            put_formula(ws_dash,r,col,f'=IF(COUNTIF(\'03_計算\'!$D$5:$D$139,"{ING_CODES[i]}")=COUNTIFS(\'03_計算\'!$D$5:$D$139,"{ING_CODES[i]}",\'03_計算\'!${ccol}$5:${ccol}$139,">=0")+COUNTIFS(\'03_計算\'!$D$5:$D$139,"{ING_CODES[i]}",\'03_計算\'!${ccol}$5:${ccol}$139,"<0"),SUMIF(\'03_計算\'!$D$5:$D$139,"{ING_CODES[i]}",\'03_計算\'!${ccol}$5:${ccol}$139),NA())',MONEY)
    for s,store in enumerate(STORES):
        r = 4+s; ws_dash.cell(row=r,column=18,value=store)
        put_formula(ws_dash,r,19,f'=COUNTIFS(\'03_計算\'!$B$5:$B$139,$R{r},\'03_計算\'!$Y$5:$Y$139,"異常")','0')
    for i,ing in enumerate(INGREDIENTS):
        r = 4+i; ws_dash.cell(row=r,column=20,value=ing)
        put_formula(ws_dash,r,21,f'=COUNTIFS(\'03_計算\'!$E$5:$E$139,$T{r},\'03_計算\'!$Y$5:$Y$139,"異常")','0')
    for col in range(12,22):
        ws_dash.column_dimensions[get_column_letter(col)].hidden = True
        ws_dash.column_dimensions[get_column_letter(col)].width = 2
    chart = BarChart(); chart.type = "col"; chart.style = 10
    chart.title = "全部門市｜範例食材理論 vs 實際成本（NT$）"
    chart.y_axis.title = "NT$"; chart.x_axis.title = "食材"
    chart.height = 6.8; chart.width = 30.0; chart.legend.position = "b"
    chart.visible_cells_only = False; chart.y_axis.scaling.min = 0
    chart.add_data(Reference(ws_dash,min_col=14,min_row=3,max_col=15,max_row=12),titles_from_data=True)
    chart.set_categories(Reference(ws_dash,min_col=13,min_row=4,max_row=12)); chart.shape = 4
    chart.series[0].graphicalProperties.solidFill = TEAL
    chart.series[1].graphicalProperties.solidFill = "F59E0B"
    ws_dash.add_chart(chart,"A23")
    ws_dash.merge_cells("A39:K39"); ws_dash["A39"] = "問答（選問題，直接答）"
    ws_dash["A39"].font,ws_dash["A39"].fill = SECTION_FONT,SECTION_FILL
    ws_dash["A40"] = "選擇問題"; ws_dash["A40"].font = Font(name="Microsoft JhengHei",size=10,bold=True,color=NAVY)
    ws_dash.merge_cells("B40:K40"); put_input(ws_dash,40,2,"門市03有什麼問題？")
    questions = ["門市03有什麼問題？","哪一間門市異常最多？","哪一種食材異常最多？","整體有幾項異常？"]
    dv = DataValidation(type="list",formula1='"'+",".join(questions)+'"',allow_blank=False)
    dv.error,dv.errorTitle = "請從清單選擇問題。","問答"
    dv.prompt,dv.promptTitle = "選一個問題，回答會依03_計算即時更新。","問答"
    dv.showDropDown = False; dv.showErrorMessage = True
    ws_dash.add_data_validation(dv); dv.add(ws_dash["B40"])
    ws_dash["A41"] = "回答"; ws_dash["A41"].font = Font(name="Microsoft JhengHei",size=10,bold=True,color=NAVY)
    ws_dash.merge_cells("B41:K42")
    put_formula(ws_dash,41,2,'=IF($B$40="門市03有什麼問題？",IF(MAX(\'03_計算\'!$X$23:$X$31)>\'02_配方\'!$B$4,"門市03："&INDEX(\'03_計算\'!$E$23:$E$31,MATCH(MAX(\'03_計算\'!$X$23:$X$31),\'03_計算\'!$X$23:$X$31,0))&" +"&TEXT(MAX(\'03_計算\'!$X$23:$X$31),"0%")&"，先查份量、未記報廢、盤點。",IF(COUNTIFS(\'03_計算\'!$B$5:$B$139,"門市03",\'03_計算\'!$Y$5:$Y$139,"異常")>0,"門市03有異常項目，先查紅色食材的份量、未記報廢、盤點。","門市03目前沒有異常食材。")),IF($B$40="哪一間門市異常最多？",INDEX($R$4:$R$18,MATCH(MAX($S$4:$S$18),$S$4:$S$18,0))&"異常最多，共 "&MAX($S$4:$S$18)&" 項，先查紅色食材。",IF($B$40="哪一種食材異常最多？",INDEX($T$4:$T$12,MATCH(MAX($U$4:$U$12),$U$4:$U$12,0))&"異常最多，共 "&MAX($U$4:$U$12)&" 間門市，先查份量、未記報廢、盤點。","整體有 "&COUNTIF(\'03_計算\'!$Y$5:$Y$139,"異常")&" 項異常／135 項，先處理紅色項目。")))')
    ws_dash["B41"].font = Font(name="Microsoft JhengHei",size=12,color=DARK)
    ws_dash["B41"].alignment = Alignment(wrap_text=True,vertical="top")
    ws_dash.merge_cells("A43:K43"); ws_dash["A43"] = "註：問答由 Excel 公式驅動，不是模型、不是連網、不是生成式 AI。"
    ws_dash["A43"].font = Font(name="Microsoft JhengHei",size=9,italic=True,color="64748B")
    ws_dash.row_dimensions[41].height = ws_dash.row_dimensions[42].height = 20
    ws_dash.column_dimensions["A"].width = 14
    for col in range(2,11): ws_dash.column_dimensions[get_column_letter(col)].width = 13.5
    ws_dash.column_dimensions["K"].width = 20
    ws_dash.freeze_panes = "B5"; ws_dash.print_area = "A1:K43"
    ws_dash.page_setup.paperSize = ws_dash.PAPERSIZE_A3; ws_dash.page_setup.fitToHeight = 1
    protect(ws_dash); wb.active = wb.index(ws_dash); wb.save(OUTPUT); print(OUTPUT)

if __name__ == "__main__":
    build()
