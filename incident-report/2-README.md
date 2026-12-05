# incident-report

Offline single-file generator of incident-reporting draft documents for Taiwan-regulated financial institutions: a regulator phone-report script, the official personal-data incident report & record form (FSC attachment format), and an internal memo, with the three statutory deadline tracks (30 minutes / 72 hours / 7 business days) computed from the entered times.

**Status:** Sample
**Evidence state:** legal basis verified against primary sources on 2026-12-03 (links inside the tool's reference section); official government holiday tables for 2026 and 2027 built in (DGPA office calendar, data.gov.tw dataset 14718); other years derived and flagged; see Unconfirmed below.
**Scenario and data:** fictional. Any resemblance to real organizations is coincidental.

## What it shows
Turning a hard regulatory reporting obligation into a deterministic local tool: fixed statutory deadlines computed in the browser, official form fields reproduced from the regulator's published attachment, placeholders for anything not yet known.

## How to use / run
Open `index.html` in any modern browser. No install, no server, no network: the file makes no external requests and stores only the language preference locally, never input data. Fill the form, press 產出草稿, then copy or download the three drafts.

## Contents
- `index.html` — the tool (bilingual UI, Traditional Chinese / English, auto-picked by browser locale with a manual toggle; the statutory drafts it produces are Chinese by law and practice)
- `tests/acceptance-cases.md` — acceptance checks with expected values, including a holiday-spanning deadline case
- `manifest.json` — work metadata

## Limits
Reference template only. All outputs are drafts, not formal filing documents; they must be completed and checked by the institution's own compliance staff before any use. Not legal advice, no guarantee of passing regulatory review; users must verify deadlines and content against the regulator's latest announcements and complete institution-specific fields themselves.

## Unconfirmed (as of 2026-12-03)
1. The insurance association's incident-reporting implementation principles (資訊安全事件通報應變作業實施原則) are not public; their grading and time limits are not included.
2. The PDPA §12(4) sub-regulation on mandatory authority reporting: the amendment is not yet in force and the sub-regulation is not confirmed.
3. "Business day" is undefined in the regulation; the tool counts Mon–Fri excluding government holidays. Years 2026 and 2027 use the official DGPA table embedded in the file; any other year is derived by rule (fixed dates, lunar calendar, make-up-day shift; matches the official 2026 and 2027 tables) and the tool shows a visible 「推算」 warning whenever a deadline touches a derived year. Adjusted holidays and make-up working days cannot be derived: an optional on-screen field lets the user add them for the current session only (nothing is stored). The official table needs an annual update when the next year is published.
4. The 30-minute rule's starting point ("after confirmation") has no official interpretation; the tool starts from the user-entered confirmation time.
