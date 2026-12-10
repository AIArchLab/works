#!/usr/bin/env python3
"""Build the AIArchLab 15-store ingredient-cost MVP workbook.

The workbook is intentionally formula-driven:
01_貼資料 (inputs) + 02_配方 (standards) -> 03_計算 -> 04_儀表板.
All sample names and numbers are de-identified examples.
"""

from pathlib import Path

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Protection, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "store-ingredient-cost.xlsx"

STORES = [f"門市{i:02d}" for i in range(1, 16)]
INGREDIENTS = [f"範例食材{i}" for i in range(1, 10)]
DISHES = ["範例菜品A", "範例菜品B", "範例菜品C"]

# Standard usage per serving, rows=dishes, columns=ingredients.
UNIT_PRICES = [12, 8, 25, 6, 18, 9, 30, 15, 7]  # Fictional sample prices, currency per usage unit.

RECIPE = [
    [0.20, 0.15, 0.10, 0.05, 0.12, 0.08, 0.06, 0.10, 0.04],
    [0.10, 0.05, 0.20, 0.15, 0.08, 0.12, 0.04, 0.06, 0.10],
    [0.00, 0.10, 0.05, 0.20, 0.06, 0.10, 0.14, 0.08, 0.12],
]

# Deterministic de-identified sales. Store 03 is fixed so the example story
# lands on 範例食材1 +18%.
SALES = []
for idx in range(15):
    SALES.append([
        92 + ((idx * 17) % 55),
        74 + ((idx * 23) % 48),
        58 + ((idx * 19) % 42),
    ])
SALES[2] = [120, 90, 70]

# Actual/estimated factors. Mostly inside tolerance, with a readable mix of
# high and low exceptions. The story matters more than the sample numbers.
FACTORS = []
for s in range(15):
    row = []
    for i in range(9):
        key = (s * 9 + i) % 17
        if key in (0, 7):
            factor = 1.09 + (key % 5) * 0.02
        elif key == 11:
            factor = 0.91
        else:
            factor = 0.98 + ((s + i) % 5) * 0.01
        row.append(factor)
    FACTORS.append(row)
FACTORS[2][0] = 1.18

NAVY = "17365D"
TEAL = "0F766E"
LIGHT_BLUE = "DCE6F1"
LIGHT_GREY = "F2F2F2"
YELLOW = "FFF2CC"
GREEN_FILL = "C6EFCE"
GREEN_FONT = "006100"
RED_FILL = "FFC7CE"
RED_FONT = "9C0006"
WHITE = "FFFFFF"
DARK = "1F2937"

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


def style_title(ws, cell_range, text):
    ws.merge_cells(cell_range)
    cell = ws[cell_range.split(":")[0]]
    cell.value = text
    cell.font = TITLE_FONT
    cell.fill = TITLE_FILL
    cell.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[cell.row].height = 28


def style_header_row(ws, row, columns):
    for col in range(1, columns + 1):
        cell = ws.cell(row=row, column=col)
        cell.font = HEADER_FONT
        cell.fill = HEADER_FILL
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = BORDER
    ws.row_dimensions[row].height = 30


def protect_sheet(ws):
    ws.protection.sheet = True
    ws.protection.enable()
    ws.protection.formatCells = False
    ws.protection.formatColumns = False
    ws.protection.formatRows = False
    ws.protection.insertRows = True
    ws.protection.deleteRows = True
    ws.protection.sort = False
    ws.protection.autoFilter = False


def unlock(cell):
    cell.protection = Protection(locked=False)


def estimated_usage(store_idx, ingredient_idx):
    return sum(SALES[store_idx][d] * RECIPE[d][ingredient_idx] for d in range(3))


def inventory_values(actual):
    """Split actual usage into plausible opening/purchase/ending/waste values."""
    opening = round(actual * 0.35, 2)
    purchases = round(actual * 0.85, 2)
    recorded_waste = round(actual * 0.01, 2)
    ending = round(opening + purchases - recorded_waste - actual, 2)
    if ending < 0:
        purchases = round(purchases - ending + 1, 2)
        ending = round(opening + purchases - recorded_waste - actual, 2)
    return opening, purchases, ending, recorded_waste


def build():
    wb = Workbook()
    wb.properties.title = "15間門市食材成本 MVP"
    wb.properties.creator = "AIArchLab"
    wb.properties.description = "De-identified, formula-driven Excel dashboard MVP (SPEC v0.5.0)."

    ws_input = wb.active
    ws_input.title = "01_貼資料"
    ws_recipe = wb.create_sheet("02_配方")
    ws_calc = wb.create_sheet("03_計算")
    ws_dash = wb.create_sheet("04_儀表板")

    for ws, color in [
        (ws_input, "F59E0B"),
        (ws_recipe, "0F766E"),
        (ws_calc, "64748B"),
        (ws_dash, NAVY),
    ]:
        ws.sheet_properties.tabColor = color
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 0
        ws.page_setup.orientation = "landscape"
        ws.print_options.horizontalCentered = True

    # ------------------------------------------------------------------ 01
    style_title(ws_input, "A1:F1", "01_貼資料｜銷售與進銷存")
    ws_input.merge_cells("A2:F2")
    ws_input["A2"] = "黃色格是目前範例格式的貼上區。業主的點餐率與採購表需先對照欄位定義，再轉入此格式；範例資料已去識別化。"
    ws_input["A2"].font = SMALL_FONT
    ws_input["A2"].alignment = Alignment(wrap_text=True, vertical="center")
    ws_input.row_dimensions[2].height = 24

    ws_input.merge_cells("A4:F4")
    ws_input["A4"] = "銷售貼上區"
    ws_input["A4"].font = SECTION_FONT
    ws_input["A4"].fill = SECTION_FILL
    headers = ["門市"] + [f"{dish}銷售份數" for dish in DISHES]
    for col, header in enumerate(headers, start=1):
        ws_input.cell(row=5, column=col, value=header)
    style_header_row(ws_input, 5, 4)
    for s, store in enumerate(STORES):
        row = 6 + s
        ws_input.cell(row=row, column=1, value=store).font = BODY_FONT
        ws_input.cell(row=row, column=1).border = BORDER
        for d, value in enumerate(SALES[s], start=2):
            cell = ws_input.cell(row=row, column=d, value=value)
            cell.font = INPUT_FONT
            cell.fill = INPUT_FILL
            cell.number_format = '#,##0'
            cell.border = BORDER
            cell.alignment = Alignment(horizontal="right")
            unlock(cell)

    ws_input.merge_cells("A22:F22")
    ws_input["A22"] = "進銷存貼上區（實際用量 = 期初庫存 + 本期進貨 - 期末庫存 - 已記錄報廢）"
    ws_input["A22"].font = SECTION_FONT
    ws_input["A22"].fill = SECTION_FILL
    inv_headers = ["門市", "食材", "期初庫存", "本期進貨", "期末庫存", "已記錄報廢"]
    for col, header in enumerate(inv_headers, start=1):
        ws_input.cell(row=23, column=col, value=header)
    style_header_row(ws_input, 23, 6)

    inv_row = 24
    for s, store in enumerate(STORES):
        for i, ingredient in enumerate(INGREDIENTS):
            actual = round(estimated_usage(s, i) * FACTORS[s][i], 2)
            values = inventory_values(actual)
            ws_input.cell(row=inv_row, column=1, value=store).font = BODY_FONT
            ws_input.cell(row=inv_row, column=2, value=ingredient).font = BODY_FONT
            for col in (1, 2):
                ws_input.cell(row=inv_row, column=col).border = BORDER
                if s % 2:
                    ws_input.cell(row=inv_row, column=col).fill = ALT_FILL
            for col, value in enumerate(values, start=3):
                cell = ws_input.cell(row=inv_row, column=col, value=value)
                cell.font = INPUT_FONT
                cell.fill = INPUT_FILL
                cell.number_format = '#,##0.00'
                cell.border = BORDER
                cell.alignment = Alignment(horizontal="right")
                unlock(cell)
            inv_row += 1

    ws_input.column_dimensions["A"].width = 14
    ws_input.column_dimensions["B"].width = 20
    for col in "CDEF":
        ws_input.column_dimensions[col].width = 16
    ws_input.freeze_panes = "A6"
    ws_input.auto_filter.ref = "A23:F158"
    ws_input.sheet_properties.pageSetUpPr.fitToPage = True
    protect_sheet(ws_input)

    # ------------------------------------------------------------------ 02
    style_title(ws_recipe, "A1:J1", "02_配方｜標準用量、範例單價與誤差門檻")
    ws_recipe.merge_cells("A2:J2")
    ws_recipe["A2"] = "黃色格可調整。標準用量與單價皆為範例；單價單位是元／用量單位，正式成本需依業主確認的單價基準替換。"
    ws_recipe["A2"].font = SMALL_FONT
    ws_recipe["A2"].alignment = Alignment(wrap_text=True, vertical="center")

    ws_recipe["A3"] = "誤差門檻"
    ws_recipe["B3"] = 0.05
    ws_recipe["A4"] = "預估準確門檻"
    ws_recipe["B4"] = 0.02
    for row in (3, 4):
        ws_recipe.cell(row=row, column=1).font = Font(
            name="Microsoft JhengHei", size=10, bold=True, color=NAVY
        )
        ws_recipe.cell(row=row, column=1).fill = SECTION_FILL
        ws_recipe.cell(row=row, column=1).border = BORDER
        cell = ws_recipe.cell(row=row, column=2)
        cell.font = INPUT_FONT
        cell.fill = INPUT_FILL
        cell.number_format = '0%'
        cell.border = BORDER
        cell.alignment = Alignment(horizontal="right")
        unlock(cell)
    ws_recipe.merge_cells("D3:J3")
    ws_recipe["D3"] = "差異率絕對值高於誤差門檻 = 紅色；誤差內 = 綠色。"
    ws_recipe["D3"].font = SMALL_FONT
    ws_recipe.merge_cells("D4:J4")
    ws_recipe["D4"] = "差異率絕對值不超過預估準確門檻，狀態顯示「預估準確」。"
    ws_recipe["D4"].font = SMALL_FONT

    ws_recipe.merge_cells("A6:J6")
    ws_recipe["A6"] = "配方標準用量（每份）"
    ws_recipe["A6"].font = SECTION_FONT
    ws_recipe["A6"].fill = SECTION_FILL
    ws_recipe.cell(row=7, column=1, value="菜品＼食材")
    # Keep the matrix at B8:J10 so calculation formulas stay readable.
    for i, ingredient in enumerate(INGREDIENTS, start=2):
        ws_recipe.cell(row=7, column=i, value=ingredient)
    style_header_row(ws_recipe, 7, 10)
    for d, dish in enumerate(DISHES):
        row = 8 + d
        ws_recipe.cell(row=row, column=1, value=dish).font = BODY_FONT
        ws_recipe.cell(row=row, column=1).border = BORDER
        for i, value in enumerate(RECIPE[d], start=2):
            cell = ws_recipe.cell(row=row, column=i, value=value)
            cell.font = INPUT_FONT
            cell.fill = INPUT_FILL
            cell.number_format = '0.00'
            cell.border = BORDER
            cell.alignment = Alignment(horizontal="right")
            unlock(cell)

    ws_recipe.cell(row=11, column=1, value="範例單價（元/用量單位）").font = BODY_FONT
    ws_recipe.cell(row=11, column=1).border = BORDER
    for i, value in enumerate(UNIT_PRICES, start=2):
        cell = ws_recipe.cell(row=11, column=i, value=value)
        cell.font = INPUT_FONT
        cell.fill = INPUT_FILL
        cell.number_format = '#,##0.00'
        cell.border = BORDER
        cell.alignment = Alignment(horizontal="right")
        unlock(cell)

    ws_recipe.column_dimensions["A"].width = 18
    for col in range(2, 11):
        ws_recipe.column_dimensions[get_column_letter(col)].width = 14
    ws_recipe.freeze_panes = "B8"
    protect_sheet(ws_recipe)

    # ------------------------------------------------------------------ 03
    style_title(ws_calc, "A1:L1", "03_計算｜門市 x 食材（135列）")
    ws_calc.merge_cells("A2:L2")
    ws_calc["A2"] = "公式鎖在這一張。每一列只講一件事：誰、多多少、可能為什麼、先查什麼。"
    ws_calc["A2"].font = SMALL_FONT
    calc_headers = ["門市", "食材", "預估用量", "實際用量", "差異量", "差異率", "狀態", "一句話故事", "範例單價", "預估成本", "實際成本", "差異金額"]
    for col, header in enumerate(calc_headers, start=1):
        ws_calc.cell(row=4, column=col, value=header)
    style_header_row(ws_calc, 4, 12)

    calc_row = 5
    for s, store in enumerate(STORES):
        sales_row = 6 + s
        for i, ingredient in enumerate(INGREDIENTS):
            inv = 24 + s * 9 + i
            recipe_col = get_column_letter(2 + i)
            ws_calc.cell(row=calc_row, column=1, value=store)
            ws_calc.cell(row=calc_row, column=2, value=ingredient)
            ws_calc.cell(
                row=calc_row,
                column=3,
                value=(
                    f"='01_貼資料'!$B{sales_row}*'02_配方'!{recipe_col}$8"
                    f"+'01_貼資料'!$C{sales_row}*'02_配方'!{recipe_col}$9"
                    f"+'01_貼資料'!$D{sales_row}*'02_配方'!{recipe_col}$10"
                ),
            )
            ws_calc.cell(
                row=calc_row,
                column=4,
                value=(
                    f"=IF(COUNT('01_貼資料'!C{inv}:F{inv})=0,\"\","
                    f"'01_貼資料'!C{inv}+'01_貼資料'!D{inv}"
                    f"-'01_貼資料'!E{inv}-'01_貼資料'!F{inv})"
                ),
            )
            ws_calc.cell(row=calc_row, column=5, value=f"=IF(D{calc_row}=\"\",\"\",D{calc_row}-C{calc_row})")
            ws_calc.cell(
                row=calc_row,
                column=6,
                value=(
                    f"=IF(D{calc_row}=\"\",\"\","
                    f"IF(C{calc_row}=0,IF(D{calc_row}=0,0,\"無理論用量\"),E{calc_row}/C{calc_row}))"
                ),
            )
            ws_calc.cell(
                row=calc_row,
                column=7,
                value=(
                    f"=IF(D{calc_row}=\"\",\"資料不足\","
                    f"IF(AND(C{calc_row}=0,D{calc_row}<>0),\"高於誤差\","
                    f"IF(ABS(F{calc_row})<='02_配方'!$B$4,\"預估準確\","
                    f"IF(ABS(F{calc_row})<='02_配方'!$B$3,\"誤差內\",\"高於誤差\"))))"
                ),
            )
            ws_calc.cell(
                row=calc_row,
                column=8,
                value=(
                    f"=IF(G{calc_row}=\"資料不足\","
                    f"A{calc_row}&\"，\"&B{calc_row}&\"，庫存資料未填，先補期初、進貨、期末、報廢。\","
                    f"IF(AND(C{calc_row}=0,D{calc_row}<>0),"
                    f"A{calc_row}&\"，\"&B{calc_row}&\"，理論用量 0、實際用了 \"&TEXT(D{calc_row},\"0.00\")&"
                    f"\"，可能是配方漏設、銷售漏記、盤點算錯，先查這三樣。\","
                    f"IF(G{calc_row}=\"高於誤差\","
                    f"IF(F{calc_row}>0,"
                    f"A{calc_row}&\"，\"&B{calc_row}&\"，多用了 \"&TEXT(F{calc_row},\"0%\")&"
                    f"\"，可能是份量給太多、報廢沒記、盤點算錯，先查這三樣。\","
                    f"A{calc_row}&\"，\"&B{calc_row}&\"，少用了 \"&TEXT(ABS(F{calc_row}),\"0%\")&"
                    f"\"，可能是份量給太少、進貨漏記、盤點算錯，先查這三樣。\"),"
                    f"A{calc_row}&\"，\"&B{calc_row}&\"，差異 \"&TEXT(F{calc_row},\"+0%;-0%;0%\")&"
                    f"\"，在誤差內，先不用查。\")))"
                ),
            )
            ws_calc.cell(row=calc_row, column=9, value=f"='02_配方'!{recipe_col}$11")
            ws_calc.cell(row=calc_row, column=10, value=f"=C{calc_row}*I{calc_row}")
            ws_calc.cell(row=calc_row, column=11, value=f"=IF(D{calc_row}=\"\",\"\",D{calc_row}*I{calc_row})")
            ws_calc.cell(row=calc_row, column=12, value=f"=IF(K{calc_row}=\"\",\"\",K{calc_row}-J{calc_row})")
            for col in range(1, 13):
                cell = ws_calc.cell(row=calc_row, column=col)
                cell.font = BODY_FONT
                cell.border = BORDER
                cell.protection = Protection(locked=True)
                if s % 2:
                    cell.fill = ALT_FILL
            for col in (3, 4, 5, 9, 10, 11, 12):
                ws_calc.cell(row=calc_row, column=col).number_format = '#,##0.00'
                ws_calc.cell(row=calc_row, column=col).alignment = Alignment(horizontal="right")
            ws_calc.cell(row=calc_row, column=6).number_format = '+0.0%;-0.0%;0.0%'
            ws_calc.cell(row=calc_row, column=6).alignment = Alignment(horizontal="right")
            ws_calc.cell(row=calc_row, column=7).alignment = Alignment(horizontal="center")
            ws_calc.cell(row=calc_row, column=8).alignment = Alignment(wrap_text=True, vertical="center")
            calc_row += 1

    ws_calc.conditional_formatting.add(
        "F5:G139",
        FormulaRule(
            formula=["ABS($F5)>'02_配方'!$B$3"],
            fill=PatternFill("solid", fgColor=RED_FILL),
            font=Font(name="Microsoft JhengHei", color=RED_FONT, bold=True),
        ),
    )
    ws_calc.conditional_formatting.add(
        "F5:G139",
        FormulaRule(
            formula=["ABS($F5)<='02_配方'!$B$3"],
            fill=PatternFill("solid", fgColor=GREEN_FILL),
            font=Font(name="Microsoft JhengHei", color=GREEN_FONT),
        ),
    )
    widths = [12, 14, 13, 13, 13, 13, 13, 72, 11, 13, 13, 13]
    for col, width in enumerate(widths, start=1):
        ws_calc.column_dimensions[get_column_letter(col)].width = width
    ws_calc.freeze_panes = "A5"
    ws_calc.auto_filter.ref = "A4:L139"
    protect_sheet(ws_calc)

    # ------------------------------------------------------------------ 04
    style_title(ws_dash, "A1:K1", "04_儀表板｜15間門市食材成本")
    ws_dash.merge_cells("A2:K2")
    ws_dash["A2"] = (
        "=\"一張表看門市 x 食材差異率；紅色=高於誤差（>\"&"
        "TEXT('02_配方'!$B$3,\"0%\")&\"），綠色=誤差內。範例資料已去識別化。\""
    )
    ws_dash["A2"].font = SMALL_FONT
    ws_dash["A2"].alignment = Alignment(wrap_text=True, vertical="center")
    ws_dash.row_dimensions[2].height = 24

    ws_dash.merge_cells("A3:K3")
    ws_dash["A3"] = "門市 x 食材差異率（實際相對預估）與各店實際成本總計（範例單價）"
    ws_dash["A3"].font = SECTION_FONT
    ws_dash["A3"].fill = SECTION_FILL
    ws_dash.cell(row=4, column=1, value="門市")
    for i, ingredient in enumerate(INGREDIENTS, start=2):
        ws_dash.cell(row=4, column=i, value=ingredient)
    style_header_row(ws_dash, 4, 11)

    for s, store in enumerate(STORES):
        row = 5 + s
        ws_dash.cell(row=row, column=1, value=store).font = Font(
            name="Microsoft JhengHei", size=10, bold=True, color=NAVY
        )
        ws_dash.cell(row=row, column=1).border = BORDER
        ws_dash.cell(row=row, column=1).alignment = Alignment(horizontal="center")
        for i in range(9):
            calc = 5 + s * 9 + i
            cell = ws_dash.cell(row=row, column=2 + i, value=f"='03_計算'!F{calc}")
            cell.font = BODY_FONT
            cell.number_format = '+0%;-0%;0%'
            cell.border = BORDER
            cell.alignment = Alignment(horizontal="right")

    ws_dash.cell(row=4, column=11, value="實際成本總計（元）")
    for s_idx, store in enumerate(STORES):
        row = 5 + s_idx
        cell = ws_dash.cell(
            row=row,
            column=11,
            value=f"=SUMIF('03_計算'!$A$5:$A$139,$A{row},'03_計算'!$K$5:$K$139)",
        )
        cell.font = Font(name="Microsoft JhengHei", size=10, bold=True, color=NAVY)
        cell.number_format = '#,##0'
        cell.border = BORDER
        cell.alignment = Alignment(horizontal="right")

    ws_dash.conditional_formatting.add(
        "B5:J19",
        FormulaRule(
            formula=["AND(ISNUMBER(B5),ABS(B5)>'02_配方'!$B$3)"],
            fill=PatternFill("solid", fgColor=RED_FILL),
            font=Font(name="Microsoft JhengHei", color=RED_FONT, bold=True),
        ),
    )
    ws_dash.conditional_formatting.add(
        "B5:J19",
        FormulaRule(
            formula=["AND(ISNUMBER(B5),ABS(B5)<='02_配方'!$B$3)"],
            fill=PatternFill("solid", fgColor=GREEN_FILL),
            font=Font(name="Microsoft JhengHei", color=GREEN_FONT),
        ),
    )

    ws_dash.conditional_formatting.add(
        "B5:J19",
        FormulaRule(
            formula=['B5="無理論用量"'],
            fill=PatternFill("solid", fgColor=RED_FILL),
            font=Font(name="Microsoft JhengHei", color=RED_FONT, bold=True),
        ),
    )
    ws_dash.conditional_formatting.add(
        "B5:J19",
        FormulaRule(
            formula=['B5=""'],
            fill=PatternFill("solid", fgColor="E5E7EB"),
            font=Font(name="Microsoft JhengHei", color="64748B"),
        ),
    )

    ws_dash.merge_cells("A20:K20")
    ws_dash["A20"] = (
        "=\"目前高於誤差 \"&COUNTIF('03_計算'!G5:G139,\"高於誤差\")&"
        "\" 項／135 項；範例實際成本總計 \"&TEXT(SUM('03_計算'!K5:K139),\"#,##0\")&"
        "\" 元，差異金額 \"&TEXT(SUM('03_計算'!L5:L139),\"+#,##0;-#,##0;0\")&\" 元。\""
    )
    ws_dash["A20"].font = Font(name="Microsoft JhengHei", size=10, bold=True, color=NAVY)
    ws_dash["A20"].alignment = Alignment(vertical="center")
    ws_dash.row_dimensions[20].height = 22

    # Hidden chart/Q&A helpers. They are calculation support, not a second
    # visible table on the dashboard.
    ws_dash["L3"] = "食材"
    ws_dash["M3"] = "預估用量"
    ws_dash["N3"] = "實際用量"
    for i, ingredient in enumerate(INGREDIENTS):
        row = 4 + i
        ws_dash.cell(row=row, column=12, value=ingredient)
        ws_dash.cell(
            row=row,
            column=13,
            value=f"=SUMIF('03_計算'!$B$5:$B$139,$L{row},'03_計算'!$C$5:$C$139)",
        )
        ws_dash.cell(
            row=row,
            column=14,
            value=f"=SUMIF('03_計算'!$B$5:$B$139,$L{row},'03_計算'!$D$5:$D$139)",
        )
        ws_dash.cell(row=row, column=18, value=ingredient)
        ws_dash.cell(
            row=row,
            column=19,
            value=(
                f"=COUNTIFS('03_計算'!$B$5:$B$139,$R{row},"
                f"'03_計算'!$G$5:$G$139,\"高於誤差\")"
            ),
        )
    for s, store in enumerate(STORES):
        row = 4 + s
        ws_dash.cell(row=row, column=16, value=store)
        ws_dash.cell(
            row=row,
            column=17,
            value=(
                f"=COUNTIFS('03_計算'!$A$5:$A$139,$P{row},"
                f"'03_計算'!$G$5:$G$139,\"高於誤差\")"
            ),
        )
    for col in range(12, 20):
        ws_dash.column_dimensions[get_column_letter(col)].hidden = True
        ws_dash.column_dimensions[get_column_letter(col)].width = 2
    ws_dash.column_dimensions["K"].width = 18

    chart = BarChart()
    chart.type = "col"
    chart.style = 10
    chart.title = "全部門市｜範例食材預估 vs 實際用量"
    chart.y_axis.title = "用量（範例單位）"
    chart.x_axis.title = "食材"
    chart.height = 6.8
    chart.width = 30.0
    chart.legend.position = "b"
    chart.visible_cells_only = False
    chart.y_axis.scaling.min = 0
    data = Reference(ws_dash, min_col=13, min_row=3, max_col=14, max_row=12)
    cats = Reference(ws_dash, min_col=12, min_row=4, max_row=12)
    chart.add_data(data, titles_from_data=True)
    chart.set_categories(cats)
    chart.shape = 4
    chart.series[0].graphicalProperties.solidFill = "0F766E"
    chart.series[1].graphicalProperties.solidFill = "F59E0B"
    ws_dash.add_chart(chart, "A23")

    # Q&A: in this Excel MVP the answer is formula-driven from 03_計算,
    # so changing inputs changes the answer without an external service.
    ws_dash.merge_cells("A39:K39")
    ws_dash["A39"] = "問答（選問題，直接答）"
    ws_dash["A39"].font = SECTION_FONT
    ws_dash["A39"].fill = SECTION_FILL
    ws_dash["A40"] = "選擇問題"
    ws_dash["A40"].font = Font(name="Microsoft JhengHei", size=10, bold=True, color=NAVY)
    ws_dash.merge_cells("B40:K40")
    ws_dash["B40"] = "門市03有什麼問題？"
    ws_dash["B40"].font = INPUT_FONT
    ws_dash["B40"].fill = INPUT_FILL
    ws_dash["B40"].border = BORDER
    ws_dash["B40"].alignment = Alignment(vertical="center")
    unlock(ws_dash["B40"])

    questions = [
        "門市03有什麼問題？",
        "哪一間門市異常最多？",
        "哪一種食材異常最多？",
        "整體有幾項高於誤差？",
    ]
    dv = DataValidation(type="list", formula1='"' + ",".join(questions) + '"', allow_blank=False)
    dv.error = "請從清單選擇問題。"
    dv.errorTitle = "問答"
    dv.prompt = "選一個問題，回答會依03_計算即時更新。"
    dv.promptTitle = "問答"
    dv.showDropDown = False
    dv.showErrorMessage = True
    ws_dash.add_data_validation(dv)
    dv.add(ws_dash["B40"])

    ws_dash["A41"] = "回答"
    ws_dash["A41"].font = Font(name="Microsoft JhengHei", size=10, bold=True, color=NAVY)
    ws_dash.merge_cells("B41:K42")
    ws_dash["B41"] = (
        "=IF($B$40=\"門市03有什麼問題？\","
        "IF(MAX('03_計算'!$F$23:$F$31)>'02_配方'!$B$3,"
        "\"門市03：\"&INDEX('03_計算'!$B$23:$B$31,"
        "MATCH(MAX('03_計算'!$F$23:$F$31),'03_計算'!$F$23:$F$31,0))&"
        "\" +\"&TEXT(MAX('03_計算'!$F$23:$F$31),\"0%\")&\"，先查份量、報廢、盤點。\","
        "IF(COUNTIFS('03_計算'!$A$5:$A$139,\"門市03\",'03_計算'!$G$5:$G$139,\"高於誤差\")>0,"
        "\"門市03有高於誤差項目，先查紅色食材的份量、報廢、盤點。\","
        "\"門市03目前沒有高於誤差的食材。\")),"
        "IF($B$40=\"哪一間門市異常最多？\","
        "INDEX($P$4:$P$18,MATCH(MAX($Q$4:$Q$18),$Q$4:$Q$18,0))&"
        "\"異常最多，共 \"&MAX($Q$4:$Q$18)&\" 項高於誤差，先查紅色食材的份量、報廢、盤點。\","
        "IF($B$40=\"哪一種食材異常最多？\","
        "INDEX($R$4:$R$12,MATCH(MAX($S$4:$S$12),$S$4:$S$12,0))&"
        "\"異常最多，共 \"&MAX($S$4:$S$12)&\" 間門市高於誤差，先查份量、報廢、盤點。\","
        "\"整體有 \"&COUNTIF('03_計算'!$G$5:$G$139,\"高於誤差\")&"
        "\" 項高於誤差／135 項，先處理紅色項目。\")))"
    )
    ws_dash["B41"].font = Font(name="Microsoft JhengHei", size=12, color=DARK)
    ws_dash["B41"].alignment = Alignment(wrap_text=True, vertical="top")
    ws_dash.merge_cells("A43:K43")
    ws_dash["A43"] = "註：問答由 Excel 公式驅動，不是模型、不是連網、不是生成式 AI。"
    ws_dash["A43"].font = Font(name="Microsoft JhengHei", size=9, italic=True, color="64748B")
    ws_dash["A43"].alignment = Alignment(vertical="center")
    ws_dash["B41"].border = BORDER
    for row in (41, 42):
        ws_dash.row_dimensions[row].height = 20

    ws_dash.column_dimensions["A"].width = 14
    for col in range(2, 11):
        ws_dash.column_dimensions[get_column_letter(col)].width = 13.5
    ws_dash.freeze_panes = "B5"
    ws_dash.print_area = "A1:K43"
    ws_dash.page_setup.paperSize = ws_dash.PAPERSIZE_A3
    ws_dash.page_setup.fitToWidth = 1
    ws_dash.page_setup.fitToHeight = 1
    ws_dash.sheet_properties.pageSetUpPr.fitToPage = True
    protect_sheet(ws_dash)

    wb.active = wb.index(ws_dash)
    wb.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    build()
