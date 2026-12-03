# incident-report

Offline single-file generator of incident-reporting draft documents for Taiwan-regulated financial institutions: a regulator phone-report script, the official personal-data incident report & record form (FSC attachment format), and an internal memo, with the three statutory deadline tracks (30 minutes / 72 hours / 7 business days) computed from the entered times.

**Status:** Sample
**Evidence state:** legal basis verified against primary sources on 2026-12-03 (links inside the tool's reference section); 2026 national-holiday table built in; see Unconfirmed below.
**Scenario and data:** fictional. Any resemblance to real organizations is coincidental.

## What it shows
Turning a hard regulatory reporting obligation into a deterministic local tool: fixed statutory deadlines computed in the browser, official form fields reproduced from the regulator's published attachment, placeholders for anything not yet known.

## How to use / run
Open `index.html` in any modern browser. No install, no server, no network: the file makes no external requests and stores no data. Fill the form, press 產出草稿, then copy or download the three drafts.

## Contents
- `index.html` — the tool (bilingual UI, Traditional Chinese / English, auto-picked by browser locale with a manual toggle; the statutory drafts it produces are Chinese by law and practice)
- `tests/acceptance-cases.md` — acceptance checks with expected values, including a holiday-spanning deadline case
- `manifest.json` — work metadata

## Limits
Reference template only. All outputs are drafts, not formal filing documents; they must be completed and checked by the institution's own compliance staff before any use. Not legal advice, no guarantee of passing regulatory review; users must verify deadlines and content against the regulator's latest announcements and complete institution-specific fields themselves.

## Unconfirmed (as of 2026-12-03)
1. The insurance association's incident-reporting implementation principles (資訊安全事件通報應變作業實施原則) are not public; their grading and time limits are not included.
2. The PDPA §12(4) sub-regulation on mandatory authority reporting: the amendment is not yet in force and the sub-regulation is not confirmed.
3. "Business day" is undefined in the regulation; the tool counts Mon–Fri excluding published national holidays (built-in 2026 table, needs annual updates).
4. The 30-minute rule's starting point ("after confirmation") has no official interpretation; the tool starts from the user-entered confirmation time.
