# Acceptance cases

Run by opening `index.html` locally (double-click, or serve the folder with any static file server). All checks are deterministic; expected values below were cross-computed independently of the tool (2026-12-03).

## Case 1 — baseline (2026-12-02 14:00)
- Input: found 2026-12-02 14:00, confirmed 2026-12-02 14:10, harm = 是, major incident = checked.
- Expected:
  - A1 phone-report cutoff: **2026-12-02 14:40（週三）** (confirmed + 30 minutes)
  - A2 filing cutoff: **2026-12-11 23:59（週五）** (7 business days from the next day; no holidays in span)
  - B 72-hour cutoff: **2026-12-05 14:00（週六）** (weekends/holidays count)

## Case 2 — holiday-spanning (2026-09-24 10:00)
- Input: found 2026-09-24 10:00, confirmed 2026-09-24 10:30, harm = 是, major incident = checked.
- Expected:
  - A1: **2026-09-24 11:00（週四）**
  - A2: **2026-10-07 23:59（週三）**; the note must list excluded holidays **2026-09-25 (中秋節) and 2026-09-28 (教師節)**
  - B: **2026-09-27 10:00（週日）**

## Case 3 — Lunar New Year span (2026-02-13 09:00)
- Input: found 2026-02-13 09:00, confirmed 2026-02-13 09:30, harm = 是, major incident = checked.
- Expected:
  - A1: **2026-02-13 10:00（週五）**
  - A2: **2026-03-04 23:59（週三）**; the note must list excluded holidays **2026-02-16 … 2026-02-20 (春節) and 2026-02-27 (和平紀念日補假)**
  - B: **2026-02-16 09:00（週一）**

## General checks
- Empty form → pressing 產出草稿 lists the 9 missing required fields and produces no drafts.
- The record-form draft reproduces every field of the FSC attachment 「個人資料侵害事故通報與紀錄表」 (six incident-type checkboxes, 一般/特種 counts, 72-hour yes/no, notes 1–2).
- The memo draft has the four headings: 一、事件經過 / 二、影響評估 / 三、應變措施 / 四、後續時程.
- Copy buttons write the full draft to the clipboard; download buttons save UTF-8 .txt files.
- The page makes no external network requests (checkable in browser dev tools, Network tab).
- Disclaimer block states: 參考範本 / 不保證通過審查 / 不構成法律意見.
