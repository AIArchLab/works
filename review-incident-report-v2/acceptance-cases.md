# Acceptance cases

Run by opening `index.html` locally (double-click, or serve the folder with any static file server). All checks are deterministic; expected values below were cross-computed independently of the tool (2026-12-03).

## Case 1 — baseline (2026-12-02 14:00)
- Input: found 2026-12-02 14:00, confirmed 2026-12-02 14:10, harm = 是, major incident = checked.
- Expected:
  - A1 phone-report cutoff: **2026-12-02 14:40（週三）** (confirmed + 30 minutes)
  - A2 filing cutoff: **2026-12-11（週五，當日截止，條文未訂時刻）** (7 business days from the next day; no holidays in span)
  - B 72-hour cutoff: **2026-12-05 14:00（週六）** (weekends/holidays count)

## Case 2 — holiday-spanning (2026-09-24 10:00)
- Input: found 2026-09-24 10:00, confirmed 2026-09-24 10:30, harm = 是, major incident = checked.
- Expected:
  - A1: **2026-09-24 11:00（週四）**
  - A2: **2026-10-07（週三，當日截止，條文未訂時刻）**; the note must list excluded holidays **2026-09-25 (中秋節) and 2026-09-28 (教師節)**
  - B: **2026-09-27 10:00（週日）**

## Case 3 — Lunar New Year span (2026-02-13 09:00)
- Input: found 2026-02-13 09:00, confirmed 2026-02-13 09:30, harm = 是, major incident = checked.
- Expected:
  - A1: **2026-02-13 10:00（週五）**
  - A2: **2026-03-04（週三，當日截止，條文未訂時刻）**; the note must list excluded holidays **2026-02-16 … 2026-02-20 (春節) and 2026-02-27 (和平紀念日補假)**
  - B: **2026-02-16 09:00（週一）**

## General checks
- Empty form → pressing 產出草稿 lists the missing required fields (insurer mode 11, bank mode 10 after round 2) and produces no drafts.
- The record-form draft reproduces every field of the FSC attachment 「個人資料侵害事故通報與紀錄表」 (six incident-type checkboxes, 一般/特種 counts, 72-hour yes/no, notes 1–2).
- The memo draft has the four headings: 一、事件經過 / 二、影響評估 / 三、應變措施 / 四、後續時程.
- Copy buttons write the full draft to the clipboard; download buttons save UTF-8 .txt files.
- The page makes no external network requests (checkable in browser dev tools, Network tab).
- Disclaimer block states: 參考範本 / 不保證通過審查 / 不構成法律意見.

## Cases 5-8: occurrence time (added 2026-12-05)

New optional field: 事件發生時間 (occurrence). Line A2 (7 business days, written report) counts from the day after OCCURRENCE. If occurrence is blank, A2 shows a provisional date computed from discovery plus 「（暫以發現時間推算，需人工覆核）」 and a note. A1 (30 min from confirmation) and B (72 h from discovery) are unchanged. Occurrence later than discovery is rejected.

| # | occurrence | discovery | confirmation | expected A2 | note |
|---|---|---|---|---|---|
| 5 | 2026-12-01 23:00 | 2026-12-02 14:00 | 2026-12-02 14:10 | 2026-12-10（週四，當日截止，條文未訂時刻） | occurrence day before discovery (old tool: 12-11) |
| 6 | 2026-12-02 10:00 | 2026-12-07 09:00 | 2026-12-07 09:30 | 2026-12-11（週五，當日截止，條文未訂時刻） | 5-day gap (old tool: 12-16). B = 2026-12-10 09:00（週四）, A1 = 2026-12-07 10:00 |
| 7 | blank | 2026-12-07 09:00 | 2026-12-07 09:30 | 2026-12-16（週三，當日截止，條文未訂時刻）+ manual-review flag | provisional only |
| 8 | 2026-09-24 10:00 | 2026-09-30 10:00 | 2026-09-30 10:30 | 2026-10-07（週三，當日截止，條文未訂時刻） | holidays 09-25 中秋, 09-28 教師節 excluded |

Cases 1-3 of the original file are unchanged only when occurrence = discovery. Results above were hand-counted. test-harness.js (added in review round 1) reruns them against the real page code.

## Cases 9-12: bank / financial institution sector (added 2026-12-05, local, not deployed)

Select 機構類別 = 銀行業等「金融機構」. Line A1 (30 min from confirmation, phone to Banking Bureau first) applies to an information security incident that harms customer rights OR affects sound operation. Line A2 (7 business days) counts from the day after the actual notice to the regulator; if the notice time is blank, the date uses the confirmation time as a stand-in and is flagged for manual review. B (72 h) and C are the same as for insurers.

| # | confirmation | actual notice | expected A1 | expected A2 |
|---|---|---|---|---|
| 9 | 2026-12-07 09:30 | blank | 2026-12-07 10:00（週一） | 2026-12-16（週三，當日截止，條文未訂時刻）+ manual-review flag |
| 10 | 2026-12-07 09:30 | 2026-12-09 10:00 | 2026-12-07 10:00（週一） | 2026-12-18（週五，當日截止，條文未訂時刻） |

Run in headless Chrome against the real DOM (dom-test-mk.py builds the page, dom-test-run.sh runs it); both results matched the hand count (12-08 is day 1 for case 9).

## Review round 1 (2026-12-05, local v2.1)

Changes after an outside review (19 items; see the report to Allen). A2 deadlines now display as a date with 「當日截止，條文未訂時刻」 (the rules give no time of day). Insurer mode has a new required field 「是否足以影響保險業信譽、危及正常營運或金融秩序」 (answer 是 in cases 1-8). Bank mode shows the occurrence field too (used only for the personal data record).

| # | input | expected |
|---|---|---|
| 11 | bank, harm = 否 | A1 and A2 show 不成立; category line does not claim item 7; B and C still computed |
| 12 | insurer, impact = 否 | A1 and A2 show 不成立 |
| 13 | insurer, impact blank | one missing field reported |
| 14 | occurrence 2026-12-01 23:00, discovery 12-02 14:00 | record form shows 事件發生時間 2026-12-01 23:00; blank occurrence shows discovery time with a flag |
| 15 | any major personal data incident | 72-hour yes/no boxes both blank, due time printed |
| 16 | switch zh to en to zh after choosing type and status | selections kept |

Run: `node test-harness.js index.html` (also under other time zones, for example `TZ=America/Los_Angeles node test-harness.js index.html`; results must not change) (101 checks).

## Review round 2 (2026-12-05, local v2.2)

- All times are read and shown as Taipei time (Asia/Taipei, UTC+8), independent of the device time zone. Test: found = confirmed = 2026-03-08 01:50 gives A1 2026-03-08 02:20 and B 2026-03-11 01:50 on any device.
- Case 4 (weekend start): occurrence = discovery 2026-12-04 17:00 (Fri), confirmed 17:20. A1 2026-12-04 17:50（週五）; A2 2026-12-15（週二）(day 1 is Mon 12-07); B 2026-12-07 17:00（週一）.
- Line A has three states (applies / pending / does not arise) shared by the screen, the call script and the memo. Pending is labelled a conservative estimate, never "triggered". Does-not-arise prints a manual-classification hint instead of a readable call script, and the memo's police-notice line becomes conditional.
- New required field 「是否已查明有個人資料遭侵害」 controls line C (applies / pending / not applicable). "Major personal data incident" ticked together with "not established" is rejected.
- Line B: every place (screen, record form, memo, both languages) says the 72 hours count from discovery only as an assumption, to be confirmed with compliance. Unticked means "not yet assessed (including undecided)".
- Occurrence time blank: the record form now says 「不明，需人工覆核」 and lists the discovery time on a separate line; script and memo carry the "may be later than the real deadline" note.
- Any field change voids the earlier output (copy and download then do nothing until generated again).
- Count fields accept full-width digits and need non-negative whole numbers. The same date entered as both holiday and make-up workday is rejected.
- Bank: the deposit insurer is no longer presumed; the text says to confirm whether the institution is on the rule's list (which includes mainland China bank branches).

## Review round 3 (2026-12-05, local v2.3)
Pie's v2.2 re-review (5 items) was checked against the code and the official text. All 5 were valid in part; all were fixed in v2.3. The harness now has 174 checks (was 101). All were run under Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland, and all passed. The same harness fails 52 checks on the v2.2 file, so the new checks do discriminate.
- Bank A line: the field now asks about the whole of item 7 (information security incident AND harm). "No" only means item 7 is not met, and no "no report needed" conclusion is drawn.
- Bank central bank / CDIC: the A1 text and memo say "if a major incidental event other than item 9"; CDIC is limited to the institutions listed in point 3(3).
- Insurer pending: the `undefined` string is gone (the mark is now read from the language pack). Phone status, police notice, follow-up report and A1/A2 dates are all conditional with a "conservative estimate, not triggered" mark.
- B line: unticked and pd is not "no" = conservative estimate with a "major status not assessed, not triggered, does not mean no report is due" label. pd = no = not applicable. Ticked with pd = no is rejected. The text no longer calls discovery time the legal start.
- C line: the pending state has no immediate deadline; the record's notify section follows the three states; pd_def cites the Article 12 breach condition and Article 6(1)(1) of the FSC security regulations.
- Not run: no real-browser end-to-end suite beyond manual headless-Chrome dumps of selected cases.

## Review round 4 (2026-12-05, local v2.4)
Pie's v2.3 re-review (5 items) was checked against the code and the official text (GL002087 point 2(1) items 7 and 9 and point 3(1)(2)(3)(5); GL004241; GL000933 Article 6 and its annex; PDPA Article 12 and Enforcement Rules Article 22). All 5 were valid; all were fixed in v2.4. The harness now has 212 checks (v2.3: 174). Run and passed under Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. The same harness fails against the v2.3 file, so the new checks discriminate.
- Bank item 7: "No" and "assessing" no longer state that the incident was an information security incident or that customers were not harmed. Output only says item 7 is not met or the overall conditions are unconfirmed, and other items are for a separate manual decision. A2, memo, script hint and police-notice lines follow the same wording.
- Item 9: the screen note, memo and A1 text now carry both limbs (fine of NT$1 million or more or other major sanction; risk of major sanction from inspection results and the like).
- Insurer: the 30 minute rule (item 7 AND harm) and the materiality threshold are judged separately in the memo. impact=pending with harm=no no longer promises 30 minutes; impact=yes with harm=pending marks A1 as conservative and shows no completed or not completed status.
- B: the official record wording ("after discovering the personal data leak") is kept; the incident discovery time is labelled as a stand-in that may differ. The English field text no longer says "not timed".
- C: the three things are separate. Compromise established, whether the Article 12 conditions are met (compliance decides), and the actual notice status (left blank for the user). Nothing infers "not yet notified" or "handled immediately".
- Not run: no browser end-to-end suite; headless Chrome dumps of selected cases only.

## Review round 5 (2026-12-05, local v2.5)
Pie's v2.4 re-review items 3 and 4 were checked against the code and the official text, and both were valid. Items 1, 2 and 5 are with Pie. The harness now has 238 checks (v2.4: 212), run under Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. 17 of them fail on the v2.4 file.
- Insurer: the materiality threshold is decided first. When impact is "no", line A is off and the "harm under assessment" fact is kept only in the harm field, with no pending marker on the A1 time (a1pend is false). A pending marker is set only when line A is not off.
- Line B: a new optional field, "personal data leak discovered at" (the official record form wording). If filled, the 72 hour estimate counts from it. If blank, the incident discovery time is used as a stand-in and labelled provisional on screen, in the record and in the memo. A leak time earlier than the incident occurrence is rejected.
- Not run: no browser end-to-end suite; headless Chrome dumps of selected cases only.

## Review round 6 (2026-12-05, local v2.6)
Pie's v2.5 re-review items (1), (2), (4) and (5), plus Base44's low-severity item, were checked against GL002087 point 2(1) items 7 and 9, point 3, GL000933 Article 6 and its annex, and PDPA Article 12. All were valid and fixed. The harness now has 258 checks (v2.5: 238), run under Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. 19 fail on the v2.5 file.
- Bank item 7 pending: the A1 note says it is unconfirmed whether this is an information security incident at all; the A2 screen note says item 7 is still to be decided and the line A rules apply only if it is met.
- Item 9: the text now says the head office of a financial holding company or domestic bank must learn of it, and that the fine/sanction and the inspection results both come from the local authority.
- Line B: the leak time field is no longer called an official form field; the annex has only the question "after discovering the personal data leak" and no separate field. The field text for a ticked major incident says the field is used and a blank means a provisional stand-in. The memo for a pending B with the field blank says the incident time is a stand-in.
- Line C: with "established" the on-screen deadline keeps the Article 12 condition.
- Record: with pd = no, the leak time line is not printed.
- Layout: at a 375px viewport width the page scrolled sideways (scroll width 524px) in v2.5. The cause was grid and datetime inputs with no min-width. Fixed (scroll width 375px), measured in headless Chrome with an iframe at 390px (375px client width). Not tested on real phones.
- Not run: no full browser end-to-end suite.

## Review round 7 (2026-12-05, local v2.7)
Pie's v2.6 re-review items (1), (3), (4) and (5) were checked against GL002087 point 3(5), GL004241 points 2 and 3, GL000933 Article 6 and the Enforcement Rules Article 22. All 4 were valid and fixed. The harness now has 291 checks (v2.6: 258), run under Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. 18 fail on the v2.6 file.
- Pending A1 and A2: the "conservative estimate, not triggered" mark is part of the date itself, so the screen card, script and memo all show it once, next to the date.
- Insurer impact = pending with harm = no: the memo status says prompt notice rests on the premise that it is a major incidental event and applicability is pending.
- Line B pending with a leak time entered: the memo says the estimate counts from that time.
- pd = no: the leak time field is ignored and not validated, so an early value there no longer blocks the drafts.
- Record: website notice is no longer listed as an ordinary notice method; public means are limited to cases where individual notice would cost too much, after weighing technical feasibility and privacy (Enforcement Rules Article 22).
- Not run: no full browser end-to-end suite.

## Review round 8 (2026-12-05, local v2.8)
Pie's v2.7 re-review items (3), (4) and (5) were checked against the code and the official text (GL004241 points 2 and 3; GL000933 annex "事件發生種類"). All valid and fixed. Pie's criticism of the v2.7 matrix was also valid and is addressed below.
- Insurer, impact = pending and harm = no: the screen note, the script and the memo now say prompt telephone notification applies only if the event is decided to be a major incidental event. The A1 screen value reads "if decided to be a major incidental event: prompt" and carries no estimate mark (it has no date).
- Line B with major status not yet assessed: the screen note now names the field actually used (the leak discovery time entered, or the incident discovery time with a note that the leak time was not entered), the same way the memo and record do.
- Record form: "事件發生種類" and both record-count boxes are ticked only when personal data compromise is established (pd = yes). With "pending" or "established none" nothing is ticked and a note says the incident type entered is not yet a confirmed fact.
- Matrix, rebuilt with an oracle. The harness computes expected values independently of the page (start point, deadline, weekday, estimate marks, wording, tick boxes) and compares them with the RENDERED text: the four screen cards parsed from the page HTML, the script, the memo lines and the record lines. Dimensions: language 2 x sector/A-input (insurer: harm 3 x impact 3 x occurrence time 2; bank: harm 3 x occurrence time 2 x report time 2) x pd 3 x major 2 x leak time (blank / valid / earlier than occurrence) 3 = exactly 1080 combinations, asserted as a count. Blocked combinations (pd = no with major ticked; leak earlier than occurrence) are checked to be blocked for the right reason, to leave no drafts and to show the alert. Cross-field rules: compromise status vs ticked incident type and counts; harm/impact vs the "prompt" wording; 30-minute status vs harm; B and C not applicable with no residue when pd = no.
- Result: v2.7 fails the oracle matrix with 1700 violations in 8 rule groups; v2.8 has 0 (293 checks in all, 4 time zones).
- Not run: no full browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub, not from a real browser layout.

## Review round 9 (2026-12-05, local v2.9)
Pie's v2.8 re-review items (3), (4), (5) and the matrix gaps (a) and (b) were checked against the code and the official text (GL004241 point 3(1)(2); GL000933 Article 6; GL002087 point 3(5): the seven business days run from the day after the major incidental event is reported). All valid. The matrix criticism was valid: Pie's three mutations passed the v2.8 suite.
- (3) Insurer A1 form hint now follows the impact state (yes / no / pending) and no longer says that "No" needs only prompt notice. The bank hint is fixed and ignores a stale insurer impact value.
- (4) Line B with a major incident established and personal data compromise pending: the output flags it to be clarified, keeps the warning and the estimate, and no longer writes both "B established" and "C pending" as usable conclusions (screen, script, memo, record).
- (5) Record form: pd = pending shows the total-count line unticked with "unknown"; pd = no shows "not applicable". Entered counts are not carried over. Kind boxes are ticked only when pd = yes.
- (b) Bank stand-in start stays at the confirmation time (the day after the notice). Cases with discovery 12/7 23:30, confirmation 12/8 01:00 and a blank notice time are in the matrix; swapping the start to discovery fails.
- Matrix: 8640 combinations asserted exactly (language 2 x sector/A-input x pd 3 x major 2 x leak time 3 x times 2 incl. cross-midnight x count sets 4: 5/0, blank, 0/0, 123456789/7). Rendered text is compared line by line for screen cards, script, memo and record, including the count field. Blocked combinations (1440) are checked for the reason, no drafts, the alert text equal to the missing list, cleared deadline cards and a cleared output panel, with a stale screen pre-filled.
- Other gaps filled: about 20 validation rules with valid neighbours, fixed contacts and HTML escaping, download file names, carried-over fields, police sentence, extra and official holidays.
- Mutation test (node test-harness.js index.html --mutate): 81 planted defects including Pie's three (record panel not rendered, alert text emptied, deadline cards not cleared after a block) and the stand-in start swapped to discovery. 81 of 81 killed. One mutant (no. 48) was first not planted because of a wrong search string; fixed and killed.
- Result: 456 checks, 0 failed in Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. The v2.8 file fails the final suite: 25,872 matrix violations (H1 3744, H2 3744, H5b 3744, K1 3240, K3 3240, K4 960, B 1200, R1-R4b 6000) plus the footer version check.
- Not run: no full browser end-to-end suite. Screen text comes from the page's own code in a DOM stub.

## Review round 10 (2026-12-06, v2.10)
Pie's v2.9 re-review items (1) to (5) were taken as valid and addressed. 
- (1) Lines A, B and C are now independent. A missing or contradictory field blocks only the line it belongs to (confirmation time, harm, impact, bank report time: line A; compromise status, leak time, pd=no with major ticked: lines B and C; shared fields such as organisation, discovery time, counts: all lines). The blocked line shows a "not calculated" card and a note in the memo, the other lines are produced as usual, and the alert lists every missing field.
- (2) Line B counted from the incident discovery time (no leak time entered) now carries a provisional mark next to the date on screen, in the memo and in the record.
- (3) The phone script no longer prints the entered personal data counts unless compromise is established (pending: unknown; none: not applicable).
- (4) The mutation runner counts a mutant as killed only when an assertion fails ("KILLED by ..."). A crash is reported as ERROR and counts as not killed. Mutants stop after 75 seconds. A blocked page now returns an inert result to the tests so a dereference fails an assertion instead of crashing the suite.
- (5) New tests: Generate, Reset, Copy, Download, language and sector bindings, the stale-output rule, the urgent card class and its CSS rules, and a card-by-card urgent check in the matrix.
- Matrix: 17280 combinations (adds confirmation time ok/blank). Combinations with exactly one blocked line are compared with an unblocked twin: the other lines' cards, script or record, and memo lines must be identical; only the blocked line's own sentences may change.
- Result run: 567 checks, 0 failed in Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland.
- Mutation test (node test-harness.js index.html --mutate): 112 mutants (81 earlier plus 31 new for items (1) to (5)), 112 of 112 killed by an assertion, 0 crashed, 0 survived. The per-mutant output is in mutation-results.txt. Method, stated as run: each mutant ran against the full suite except that the oracle matrix visits a scrambled 1-in-12 sample of its 17280 combinations (this keeps one batch under the tool time limit). An earlier run with a poorly spread 1-in-16 sample let 5 mutants (Pie's alert text cleared, deadline cards not cleared, and the stand-in start swaps) survive; the sample was replaced and all 112 were re-run. Six mutants (57, 90, 92, 93, 97, 98) survived the first sampled run; 93, 97 and 98 survived even the full matrix and were fixed with new assertions (blocked cards must carry the off class; the phone script personal data count line is checked in every combination), then re-run and killed. The unmutated page passes the full 17280-combination run in 4 time zones.
- Mutants 28, 29, 33 and 48 were first not planted because their search strings no longer matched after the validation change; the strings were fixed and they are planted and killed.
- Not run: no full browser end-to-end suite.

## Review round 11 (2026-12-06, v2.11)
Pie's v2.10 re-review items (1) and (2) were checked against the code and the official text. Both valid and fixed. Pie's testing criticism was also valid: it had never received a final full test and mutation result, the mutation run sampled a fixed 1,439 of the 17,280 matrix combinations, and mutation-results.txt was not its own run.
- (1) A contradiction on line B no longer clears line C. Case: compromise established, major ticked, occurrence 08:30, leak time 08:00. Line B shows "not calculated" while the C card, the C sentences in the memo and the notice conclusion keep their own values. The blocked sets are now computed per line (A, B, C separately); only B's own fields block B, and a missing compromise status blocks B and C but not A.
- (2) "Established no compromise" with major unticked and a malformed count: the general and special counts are validated only when compromise is established (pd = yes). With pd = no or pending the counts are not entered as confirmed facts, are not validated, and no longer block line A; A1 and the phone script stay.
- Whole-property test added: 1,554 defect combinations (corrected in round 12; the round-11 text said 1,596, which counted 42 self-contradictory base states the loop skips) (language x sector x harm x pd x major x one A-defect x one B-defect x one C-defect). Each combination must block exactly its own lines and nothing else: the blocked lines show "not calculated", every other card, panel and memo line is identical to an unblocked twin run. Base states that are themselves contradictions (pd = no with major ticked, no defect planted) are skipped because the planted pd=no-with-major defect already covers them.
- Memo markers are now checked line by line: the premise line and the status line separately, because the short status marker is a substring of the premise marker and a joined-text check could not tell them apart.
- Mutation test, method as run: 125 mutants (112 earlier, 13 new for the line-C classification and the pd-gated count validation; one planned mutant dropped: withholding the record when only C is blocked is unreachable, because the page never blocks C without B). Every mutant ran the FULL 17,280-combination matrix plus every other check, single run each, 75-second limit, no sampling. One summary line per batch. Result: 125 run, 125 killed by an assertion, 0 crashed, 0 survived, 0 not planted. Two mutants survived the first full run: the blocked-C status placeholder in the memo (killed after the line-precise status check was added) and the unreachable record mutant (dropped). Full per-mutant output in mutation-results.txt.
- Speed: a full run takes about 8-9 seconds (the harness reuses two page contexts instead of building one per case), so the full matrix runs per mutant; no check was reduced for speed.
- Result run: 585 checks, 0 failed in Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. The v2.10 file fails the final suite: 15 of 585 checks (the B-line contradiction clearing C, the count blocking A, the footer version, and the new property assertions).
- Not run: no real-browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub.

## Review round 12 (2026-12-06, v2.12)
Pie's v2.11 re-review items (1) to (3) were checked against the code. All three valid and fixed. The only page change is the footer version; everything else is the test harness and the documents.
- (1) Mutation runs no longer sample and no longer stop at the first failed assertion. The scrambled 1-in-12 sample and the MUT_FULL switch are removed: every run, mutation runs included, visits all 17,280 matrix combinations in a fixed order, and the exact-combination-count assertion always runs. A mutant run executes the entire suite to completion and ends with one verdict line ("KILLED: n assertion(s) failed; first: ..." or "SURVIVED: all n checks passed"); the runner counts a mutant as killed only when a verdict line reports failed assertions, and a crash or timeout has no verdict line and counts as not killed. The runner prints one line per mutant, a summary per chunk of 10 and one final aggregate line; MUT_TIMEOUT (default 300 s), MUT_PAR (default 2), MUT_CHUNK (default 10) and MUT_FROM/MUT_TO adapt it to slower machines. One earlier harness gap this exposed: with early stops gone, the "Generate button not bound" mutant reached an unguarded handler call in the UI tests; the call is now guarded so the binding check itself is what fails.
- (2) The property-test count is exact: the assertion now requires exactly 1,554 defect combinations (not ">1000"), and the round-11 text above is corrected from 1,596 to 1,554. The 42-combination difference is the skipped base states that are themselves contradictions (pd = no with major ticked, no defect planted). The common-defects assertion is also exact (28).
- (3) The memo C conclusion is now checked by an independent oracle in both places it appears. For every matrix combination the expected class (established / pending / none / not calculated) is derived from the inputs alone, and both the section-2 status line and the section-4 C line are classified by which candidate text they show; each must match the input-derived class exactly, so the conclusion written backwards in either place, or in both at once, is caught.
- Mutation test (this round's actual run, per-mutant output in mutation-results.txt): 128 mutants (125 earlier plus 3 for item (3): the status line inverted, section 4 inverted, and both at once), 128 killed by assertions, 0 crashed, 0 survived, 0 not planted. On this machine one mutant takes about 9 seconds; the ranges 1-20, 21-36, 37-52, 53-68, 69-84, 85-100, 101-116 and 117-128 were run as separate invocations because of a per-command time limit, and each printed its own summary line.
- Result run: 585 checks, 0 failed in Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. The v2.11 file fails the final suite on 1 check (the footer version); the v2.10 file fails 15 of 585.
- Not run: no real-browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub.

## Review round 13 (2026-12-06, v2.13)
Pie's v2.12 re-review items (1) to (3) were checked against the code. All three valid and fixed. The only page change is the footer version; everything else is the test harness and the documents.
- (1) Partial blocks now assert the C line sentence by sentence. The partial-block and whole-property checks used to verify only which lines changed and whether the blocked markers showed, so a memo with line B blocked and the section-2 C conclusion written backwards still passed. Both checks now classify the C conclusion in all three places it appears (the section-5 premise line, the section-2 status line, the section-4 C line) against the input-derived class, for partially blocked combinations too.
- (2) The C-line oracle strings are fixed constants typed into the harness, never read from the page under test. The round-12 oracle read its candidate texts from the page's own dictionary, so a notice duty written backwards on the page (the section-2 and section-4 "must notify immediately" changed to "no need to notify data subjects") still classified as correct. The constants cover both languages and the C conclusions and blocked markers; a flipped text matches no candidate and fails.
- (3) Smaller default mutation batches and copy-paste commands. Defaults are now MUT_CHUNK=4 and MUT_PAR=1, a progress line prints after every 4 mutants, and the README lists per-range commands (12 mutants each) plus the full-check and per-time-zone commands.
- Mutation test (this round's actual run, per-mutant output in mutation-results.txt): 134 mutants — the 128 earlier, Pie's two escapes (the status-line C written as no-compromise, caught under a partial block; and the notice-duty text itself inverted, planted as its section-2 and section-4 halves), and three same-family additions (premise-line C inverted, section-4 C written as not applicable although established, status-line C written as established although pending). 134 killed by assertions, 0 crashed, 0 survived, 0 not planted.
- Result run: 585 checks, 0 failed in Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. The v2.12 file fails the final suite on 1 check (the footer version).
- Not run: no real-browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub.

## Review round 14 (2026-12-06, v2.14)
Pie's v2.13 re-review items (1) to (3) were checked against the code. All three valid and fixed.
- (1) Memo C conclusion: the checks now compare whole sentences, not known phrases. The section-4 C line must equal the expected sentence exactly; the section-2 status line must end with exactly the expected C segment; the section-5 premise line must end with exactly the expected C segment followed only by one of the fixed police sentences or nothing. An extra sentence appended in any of the three places, in either direction, fails. This applies to every rendered combination and to every partially blocked combination (line A or B blocked), in both languages.
- (2) Mutation runner range validation: MUT_FROM and MUT_TO must be whole numbers with 1 <= FROM <= TO <= the number of mutants (141). Anything else prints INVALID RANGE and exits 2 before any mutant runs. The summary line shows the number actually run against the number selected and the range; zero run, or run different from selected, exits non-zero.
- (3) Duplicate line name in the memo status line ("B 線B 線未計算", "line B line B not calculated"): fixed on the page. The status-line template already names each line, so the blocked markers are now just "未計算" / "not calculated". The oracle constants follow, and a new check rejects any memo in which a line name is repeated back to back (all combinations).
- Mutants: 141 in total. New 135-141: the section-4 C line with an opposite conclusion appended; the same only when line B is blocked; the status-line C segment with one appended; the premise-line C segment with one appended; the duplicate line name for B (zh), C (en) and A (zh). All 7 killed.
- Mutation test, method as run: the whole 141-mutant list was re-run in full against v2.14 (7 parallel ranges, every mutant runs the entire suite, no sampling); per-mutant output is in mutation-results.txt.
- Result run: 585 checks, 0 failed in Asia/Taipei, UTC, America/Los_Angeles and Pacific/Auckland. The v2.13 page fails the v2.14 suite on 3 checks (the footer version, the changed-memo-line check on blocked lines, and the duplicate-name check).
- Not run: no real-browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub.

## Review round 15 (2026-12-06, v2.15)
Pie's v2.14 re-review items (1) to (3) were checked against the code and reproduced. All three valid and fixed. The only page change is the footer version; everything else is the test harness and the documents.
- (1) A contradicting sentence next to the correct C sentence (for example "本案不必通知當事人。" or "No data subject notice is required.") passed in three places: on its own line below the section-4 C line, before the correct C sentence in the section-2 status line, and before it in the section-5 premise line. The old checks looked at the first matching line, or at the end of a line. The memo is now scanned as a whole against fixed constants (both languages): for the expected class each of its three C sentences must occur exactly once in the memo; no sentence of any other class may occur; and after the expected sentences are removed, nothing else in the memo may speak about the data subject notice or about line C, or carry a negation of the duty (當事人 / C 線 / 不必 / 無須 / 不需 / 無需; data subject / line C / not required / no need / need not). This runs on every rendered combination and on every partly blocked combination (including the 1,554 property combinations).
- (2) The mutation summary counted not-planted mutants as run. It now reports selected, planted, not planted, run, killed, crashed or timed out, and survived separately, and exits non-zero if any selected mutant was not planted, if run differs from planted, or if killed differs from run; with nothing run it says so. Checked by breaking the search string of mutant 141 on a copy of the page: it prints NOT PLANTED 141, "planted: 0, not planted: 1, run: 0" and exits 1.
- (3) The repeated-line-name check allows any whitespace (half width, full width, line break), common separators, or nothing between the two names, in both languages (for example "B 線　B 線", "B 線" + line break + "B 線", "line C; line C").
- Mutants: 150 in total. New 142-150: contradicting sentence on its own line below the section-4 C line (zh, en); before the correct C sentence in the status line (zh, en); before it in the premise line (zh, en); the B line name repeated behind a full-width space and behind a line break (zh); the C line name repeated behind a separator (en). All 9 killed.
- Mutation test, method as run: the whole 150-mutant list was run in full against v2.15 (7 parallel ranges, every mutant runs the entire suite, no sampling). In that first full run 136 mutants were killed and 14 timed out without a verdict because the machine was overloaded (counted as not killed by the runner); those 14 were then re-run on their own and all 14 were killed. mutation-results.txt states this in its header and marks the 14 lines.
- Not run: no real-browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub.

## Review round 16 (2026-12-06, v2.16)
Acceptance standard set by the product owner: (A) for every legal input combination the memo and the phone script are not wrong, not contradictory, not missing items; (B) after generating, editing a field, switching language, copying or downloading never yields stale content; (C) tests only need to catch real defects of types A and B, mainly by whole-text verbatim oracle comparison.
- Page fix (real bug, B): markStale() returned early when the phone script was blank (line A blocked), so the record form and the memo kept old drafts that could still be copied and downloaded. It now clears every produced draft (script, record, memo) and shows the regenerate prompt whenever any of the three exists. Regression tests (zh, en; input and change; line A only blocked, and lines A and B blocked) check all three drafts are void and the prompt is shown.
- Whitelist instead of blacklist: the memo status line must equal the fixed head, one fixed line A phrase, one fixed line B phrase and the expected line C phrase, verbatim; the premise line must equal the fixed head, one fixed A sentence, one fixed B sentence, the expected C sentence and a fixed police sentence, verbatim; every memo line must begin with a known line shape and occur the allowed number of times (the section-4 C line is compared whole). Text with no keyword, other separators, entities or zero-width characters all fail these comparisons. The per-keyword and per-separator checks of v2.15 stay as extra checks.
- Runner: a mutant now counts as run only when its process started (a start marker is written by the launcher). A batch that fails to launch is printed as NOT STARTED, counted separately as "not started (launcher failed)", and fails the run; it is never counted as run or killed.
- Mutants: 162 in total. New 151-162: keyword-free contradicting sentence below the section-4 C line, in the status line and in the premise line (zh, en); zero-width space and HTML entity in the C sentence; B and A names repeated behind slashes; three markStale mutants (never void, void without the memo, the v2.15 behaviour).
- Not run: no real-browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub.

## Review round 17 (2026-12-06, v2.17)
Pie's v2.16 re-review items (A) and (B) were checked against the code and reproduced. Both are real defects of the page and are fixed there. Acceptance standard unchanged (A: no wrong, contradictory or missing content for legal inputs; B: no stale content after editing, switching language, copying or downloading; C: whole-text oracle first).
- (A) User text was passed to String.replace as the replacement string, so "$&", "$1", "$$", "$'" and "$`" were expanded (for example a system name "Core $& Claims" became "Core {s} Claims"). Fix: every template replace on the page now passes a function as the replacement (57 places, all of them, including those that only carry config values). Same-type risk found while auditing: user text containing a placeholder such as "{t}" was substituted again by the next replace in the same chain. Fix: before drafting, braces in user text are encoded (lossless, three private-use escape codes, including for the escape character itself) and decoded in the finished draft. Other user text paths were checked: innerHTML uses esc() for every user value, no user text reaches a RegExp, eval or document.write.
- (B) A clipboard request that failed later could run the fallback copy with the old draft after the drafts were cleared. Fix: a draft version number (DRAFT_VER) goes up on every clear, regenerate, reset and language switch; the copy click captures it, and the success toast, the failure path and the fallback copy do nothing if it no longer matches. Download is synchronous and reads the current draft at click time. The only other asynchronous callbacks are the toast timer and the object URL cleanup, which hold no draft text.
- Tests: for each of 10 text fields and 11 awkward values ($&, $1, $$, $', $`, {s}, {t}, {o}, a}{b, $&$&{s}, a private-use escape character) the full script, record and memo are compared with the same output produced with a plain marker value, whole text, in zh and en (110 inputs per language). Delayed clipboard failure and delayed success are tested in 8 situations per language (edit input, edit change, language switch, only line A blocked with input, change and language switch, regenerate, reset): no copy call with an old draft and no confirmation for an old draft. The v2.16 page fails 34 of these checks.
- Mutants: 175 in total. New 161-173: raw replacement parameters (memo subject, event line, system lines, organisation), braces not encoded, not decoded, and five version-check removals. 174 and 175 are the former 161 and 162.
- Not run: no real-browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub; the clipboard is a stub whose success or failure the test triggers by hand.
- Honest account of the mutation run: the first full v2.17 pass was not clean (12 mutants not planted after the replace-function change, 3 equivalent version-check mutants survived, 3 crashes in the new tests when a button is unbound). All three causes were fixed and the full 175-mutant list was run again from scratch: 175 planted, 175 run, 175 killed, 0 crashed, 0 survived. Details at the top of mutation-results.txt.

## Review round 18 (2026-12-06, v2.18)
Pie's v2.17 re-review item (A) was checked against the code and reproduced: the drafts printed deadlines without the input they were counted from. Insurer: occurrence time 2026-12-07 08:30 fed the written report deadline but only the record carried it. Bank: the actual notice time fed the written report deadline, yet the phone script and the memo did not carry it and the script still said "call time: to be filled". Valid defect, fixed on the page.
- Inventory of every deadline the tool prints and the input it is counted from: line A call deadline (confirmation time; printed in the phone script, the memo, the screen card); line A written report deadline (insurer: occurrence time, or discovery time as a stand-in when occurrence is blank; bank: actual notice time, or confirmation time as a stand-in; printed in the phone script, the memo, the screen card); line B 72 hour deadline or estimate (personal data leak discovery time, or incident discovery time as a stand-in; printed in the record, the memo, the screen card). Line C prints no date. Business-day lists already state their holiday basis.
- Fix: each of those deadlines is now followed, in the same draft and on the card, by a basis line that names the input and its value, or says that the value was not entered and which stand-in was used (provisional). Bank phone script: when an actual notice time was entered, the "call time" line carries it with a note to check it against the real call time; when it was not entered the placeholder stays.
- Tests: in the 17,280-combination oracle matrix and in the partially blocked states, each draft must contain exactly the expected basis lines (built independently from the inputs) once each, and no others; blocked lines show none; the bank call time line is checked both ways; the screen cards must show the same basis lines. The v2.17 page fails these checks.
- Mutants: 190 in total. New 174-188: each basis line dropped in each draft, wrong time named (discovery instead of occurrence or confirmation, confirmation instead of actual notice, discovery instead of leak time), wrong wording when the value is known, call time placeholder kept, call time claimed for the insurer, card basis dropped. Two older mutants (the A1 card never urgent; memo status-line C conclusion) were re-written because the code around them changed; the second is now the status-line half only.
- Not run: no real-browser end-to-end suite. Screen text comes from the page's own rendering code in a DOM stub.
- Honest account of the mutation run: in the full 190-mutant run mutant 182 survived (the matrix never enters an actual notice time for the insurer). A targeted call-time test was added (checks 627 to 635) and 182 was re-run alone and killed. The other 189 were run on the test file before that added test, which only adds checks. Details at the top of mutation-results.txt.
