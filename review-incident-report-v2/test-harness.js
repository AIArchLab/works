// Usage: node test-harness.js [path/to/index.html]
// Loads the page's own <script> in a Node vm with a minimal DOM stub, sets form
// values, calls the page's real collect/validate/computeLines/draft functions,
// and compares against hand-counted expectations (see acceptance-cases.md).
const fs = require("fs"), vm = require("vm");
const file = process.argv[2] || "index.html";
const html = fs.readFileSync(file, "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
const code = scripts[scripts.length - 1][1];

function makeCtx() {
  const els = {};
  function el(id) {
    if (!els[id]) els[id] = {
      id, value: "", checked: false, hidden: false, innerHTML: "", textContent: "", placeholder: "",
      style: {}, options: [{}, {}, {}, {}], classList: { add() {}, remove() {} },
      parentNode: { style: {} }, handlers: {},
      addEventListener(t, f) { this.handlers[t] = f; },
      appendChild(c) { this.options.push(c); }, setAttribute() {}, getAttribute() { return null; }
    };
    return els[id];
  }
  const doc = {
    __copyOk: false,
    getElementById: el,
    querySelector(q) {
      if (q === "#f_harm input:checked") return els.__harm ? { value: els.__harm } : null;
      return null;
    },
    querySelectorAll() { return []; },
    execCommand() { return doc.__copyOk === true; },
    createElement() { return { value: "", textContent: "", style: {}, select() {} }; },
    addEventListener(t, f) { (this.l = this.l || {})[t] = f; }, documentElement: {}, body: { appendChild() {}, removeChild() {} }
  };
  const ctx = vm.createContext({
    document: doc, window: {}, navigator: { language: "zh-TW" }, location: { search: "" },
    localStorage: { getItem() { return null; }, setItem() {} },
    URLSearchParams, Blob, URL, setTimeout() {}, console
  });
  vm.runInContext(code, ctx);
  return { ctx, els, el };
}

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) pass++; else { fail++; console.log("FAIL " + name + (detail ? "  :: " + detail : "")); }
}

function run(o) {
  const { ctx, els, el } = makeCtx();
  const lang = o.lang || "zh";
  vm.runInContext(`applyLang(${JSON.stringify(lang)}); SECTOR=${JSON.stringify(o.sector || "ins")};`, ctx);
  el("f_sector").value = o.sector || "ins";
  vm.runInContext(`applyLang(${JSON.stringify(lang)});`, ctx);
  const set = (id, v) => { el(id).value = v || ""; };
  set("f_org", o.org === undefined ? "X" : o.org);
  set("f_leak", o.leak);
  set("f_occur", o.occur); set("f_report", o.report); set("f_found", o.found); set("f_confirm", o.confirm);
  set("f_type", o.type || vm.runInContext("T().types[5]", ctx));
  set("f_n_general", o.ng); set("f_n_special", o.ns); set("f_sys", "sys"); set("f_count", o.count === undefined ? "10" : o.count);
  set("f_status", vm.runInContext("T().statuses[0]", ctx)); set("f_summary", "s");
  set("f_extra", o.extra);
  set("f_pd", o.pd === undefined ? "yes" : o.pd);
  set("f_impact", o.impact === undefined ? (o.sector === "bank" ? "" : "yes") : o.impact);
  els.__harm = o.harm === undefined ? "yes" : o.harm;
  el("f_major").checked = o.major === undefined ? true : o.major;
  const v = vm.runInContext("collect()", ctx);
  const miss = vm.runInContext("validate(collect())", ctx);
  let L = null;
  if (!miss.length) {
    L = vm.runInContext("computeLines(collect())", ctx);
    vm.runInContext("generate()", ctx);
  }
  return { ctx, v, miss, L, OUT: vm.runInContext("OUT", ctx), els, el };
}

// Insurer cases 1-3, 5-8
const ins = [
  ["1", { found: "2026-12-02T14:00", confirm: "2026-12-02T14:10", occur: "2026-12-02T14:00" }, "2026-12-02 14:40（週三）", "2026-12-11（週五", "2026-12-05 14:00（週六）"],
  ["2", { found: "2026-09-24T10:00", confirm: "2026-09-24T10:30", occur: "2026-09-24T10:00" }, "2026-09-24 11:00（週四）", "2026-10-07（週三", "2026-09-27 10:00（週日）"],
  ["3", { found: "2026-02-13T09:00", confirm: "2026-02-13T09:30", occur: "2026-02-13T09:00" }, "2026-02-13 10:00（週五）", "2026-03-04（週三", "2026-02-16 09:00（週一）"],
  ["5", { occur: "2026-12-01T23:00", found: "2026-12-02T14:00", confirm: "2026-12-02T14:10" }, "2026-12-02 14:40（週三）", "2026-12-10（週四", "2026-12-05 14:00（週六）"],
  ["6", { occur: "2026-12-02T10:00", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" }, "2026-12-07 10:00（週一）", "2026-12-11（週五", "2026-12-10 09:00（週四）"],
  ["7", { occur: "", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" }, "2026-12-07 10:00（週一）", "2026-12-16（週三", "2026-12-10 09:00（週四）", true],
  ["8", { occur: "2026-09-24T10:00", found: "2026-09-30T10:00", confirm: "2026-09-30T10:30" }, "2026-09-30 11:00（週三）", "2026-10-07（週三", "2026-10-03 10:00（週六）"]
];
for (const [n, o, a1, a2, b, manual] of ins) {
  const r = run(o);
  check("ins case " + n + " validates", r.miss.length === 0, r.miss.join("|"));
  if (!r.L) continue;
  check("ins case " + n + " A1", r.L.a1.cutoff === a1, r.L.a1.cutoff);
  check("ins case " + n + " A2", r.L.a2.cutoff.startsWith(a2), r.L.a2.cutoff);
  check("ins case " + n + " B", r.L.b.cutoff === b, r.L.b.cutoff);
  check("ins case " + n + " manual flag", !!r.L.a2.manual === !!manual);
}
// Holiday list for case 2 and 3
{
  const r = run(ins[1][1]);
  check("case 2 holidays", r.L.a2.note.includes("2026-09-25") && r.L.a2.note.includes("2026-09-28"), r.L.a2.note);
  const r3 = run(ins[2][1]);
  check("case 3 holidays", r3.L.a2.note.includes("2026-02-16") && r3.L.a2.note.includes("2026-02-27"), r3.L.a2.note);
}
// Bank cases 9, 10
{
  const r9 = run({ sector: "bank", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", report: "" });
  check("bank 9 A1", r9.L.a1.cutoff === "2026-12-07 10:00（週一）", r9.L.a1.cutoff);
  check("bank 9 A2", r9.L.a2.cutoff.startsWith("2026-12-16（週三") && r9.L.a2.manual, r9.L.a2.cutoff);
  const r10 = run({ sector: "bank", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", report: "2026-12-09T10:00" });
  check("bank 10 A2", r10.L.a2.cutoff.startsWith("2026-12-18（週五") && !r10.L.a2.manual, r10.L.a2.cutoff);
}
// Review round 1 regressions
{
  // 1: bank, no harm, no sound-operation effect -> A lines do not arise
  const r = run({ sector: "bank", harm: "no", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("bank harm=no: A1 off", r.L.a1.off === true && r.L.a1.cutoff !== undefined && !/30 分鐘內/.test(r.L.a1.text) && /不代表免通報/.test(r.L.a1.text), r.L.a1.text);
  check("bank harm=no: A2 off", r.L.a2.off === true, JSON.stringify(r.L.a2));
  check("bank harm=no: category not self-contradicting", !/（七）發生資通安全事件（未造成/.test(r.OUT.script), r.OUT.script.slice(0, 400));
  check("bank harm=no: B still computed", r.L.b.cutoff !== undefined && !r.L.b.off);
  // 2: bank refs do not cite insurer sources
  const rb = run({ sector: "bank", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("bank refs1 cites source 4 only", rb.OUT.script.includes("來源四（GL002087）") && !rb.OUT.script.includes("GL004241"));
  check("bank memo refs", rb.OUT.memo.includes("來源二、三、四"));
  // 3: record occurrence time
  const rr = run({ occur: "2026-12-01T23:00", found: "2026-12-02T14:00", confirm: "2026-12-02T14:10" });
  check("record shows occurrence time", rr.OUT.record.includes("事件發生時間：2026-12-01 23:00"), rr.OUT.record.split("\n").filter(l => l.includes("事件發生時間")).join("|"));
  const rn = run({ occur: "", found: "2026-12-02T14:00", confirm: "2026-12-02T14:10" });
  check("record flags missing occurrence for manual review", rn.OUT.record.includes("事件發生時間：不明，需人工覆核") && rn.OUT.record.includes("發現時間（供參考"));
  // 4: insurer impact field
  const ri = run({ impact: "no", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("ins impact=no: A off", ri.L.a1.off && ri.L.a2.off);
  const rm = run({ impact: "", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("ins impact required", rm.miss.length === 1, rm.miss.join("|"));
  // 5: wording
  const rw = run({ sector: "bank", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("linesNote cites item 9", vm.runInContext("T().linesNote", rw.ctx).includes("第 9 款"));
  // 6: bank with stale occur does not block; occur later than discovery still rejected
  const rs = run({ sector: "bank", occur: "2026-12-08T09:00", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("occur later than discovery rejected (field visible in bank mode)", rs.miss.length === 1, rs.miss.join("|"));
  // 7: 72h boxes blank
  const r7 = run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("72h yes/no both unticked", /72 小時通報本會：□是　□否/.test(r7.OUT.record), r7.OUT.record.split("\n").filter(l => l.includes("72")).join("|"));
  // 8: language switch keeps type and status
  const rl = run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", type: "竊取" });
  rl.el("f_status").value = "已控制，進行損害清查";
  vm.runInContext('applyLang("en")', rl.ctx);
  check("zh->en keeps type", rl.el("f_type").value === "Theft", rl.el("f_type").value);
  check("zh->en keeps status", rl.el("f_status").value === "Contained, assessing damage", rl.el("f_status").value);
  vm.runInContext('applyLang("zh")', rl.ctx);
  check("en->zh keeps type", rl.el("f_type").value === "竊取", rl.el("f_type").value);
  // 9: bank reporter wording
  check("bank reporter has no 負責人 wording", !rb.OUT.script.includes("負責人"));
  // 10: bank harm label
  check("bank script harm label", rb.OUT.script.includes("（第 7 款）：是"), rb.OUT.script.split("\n").filter(l => l.includes("客戶權益")).join("|"));
  // 11/12/17
  check("A2 cutoff marks end-of-day assumption", r7.L.a2.cutoff.includes("條文未訂時刻"));
  check("insurer a1 target not restricted wording", !vm.runInContext("T().lines.a1target", r7.ctx).includes("僅適用"));
  check("content head wording", r7.OUT.script.includes("估計影響及金額"));
}
{
  const a = run({ sector: "bank", harm: "no", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("A off: script omits recipient and hotline", !a.OUT.script.includes("02-89691294") && a.OUT.script.includes("第 7 款未成立，本稿不提供 A 線"));
  const b = run({ impact: "no", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("A off (insurer): no hotline", !b.OUT.script.includes("0963"));
  const c = run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("A on: hotline kept", c.OUT.script.includes("0963-393-283"));
  check("verified date", c.OUT.script.includes("2026-12-05") && !c.OUT.script.includes("2026-12-03"));
}

// ---- Review round 2 (Pie) ----
{
  // Fixed Taipei time: results must not depend on the device time zone (run this file under several TZ values)
  const d = run({ found: "2026-03-08T01:50", confirm: "2026-03-08T01:50" });
  check("DST-edge A1 (+30 min on the Taipei clock)", d.L.a1.cutoff === "2026-03-08 02:20（週日）", d.L.a1.cutoff);
  check("DST-edge B (+72 h)", d.L.b.cutoff === "2026-03-11 01:50（週三）", d.L.b.cutoff);
  const m = run({ found: "2026-12-04T23:50", confirm: "2026-12-04T23:50" });
  check("midnight crossing A1", m.L.a1.cutoff === "2026-12-05 00:20（週六）", m.L.a1.cutoff);
  const y = run({ occur: "2026-12-30T10:00", found: "2026-12-30T10:00", confirm: "2026-12-30T10:10" });
  check("year-end A2 uses the 2027 table", y.L.a2.cutoff.startsWith("2027-01-"), y.L.a2.cutoff);
  // Case 4: weekend start
  const c4 = run({ occur: "2026-12-04T17:00", found: "2026-12-04T17:00", confirm: "2026-12-04T17:20" });
  check("case 4 A1", c4.L.a1.cutoff === "2026-12-04 17:50（週五）", c4.L.a1.cutoff);
  check("case 4 A2", c4.L.a2.cutoff.startsWith("2026-12-15（週二"), c4.L.a2.cutoff);
  check("case 4 B", c4.L.b.cutoff === "2026-12-07 17:00（週一）", c4.L.b.cutoff);
  // Tri-state A line shared by screen and drafts
  const p = run({ impact: "pending", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", occur: "2026-12-07T09:00" });
  check("pending: lines state", p.L.aState === "pending" && !p.L.a1.off);
  check("pending: script says not triggered", p.OUT.script.includes("適用性待評估") && p.OUT.script.includes("保守試算"));
  check("pending: memo says pending, not triggered", p.OUT.memo.includes("A 線適用性待評估（保守試算，非已觸發）") && !p.OUT.memo.includes("A 線重大偶發事件通報成立"));
  const o = run({ impact: "no", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("off: script has no call content", !o.OUT.script.includes("【通報內容") && o.OUT.script.includes("人工分類"));
  check("off: memo police duty conditional", o.OUT.memo.includes("A 線不成立，須人工確認") && !o.OUT.memo.includes("〔請填列機關、時間〕"));
  check("off: memo has no A2 date", !/函報詳細資料：20\d\d-/.test(o.OUT.memo));
  const on = run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", occur: "2026-12-07T09:00" });
  check("on: memo says line A applies", on.OUT.memo.includes("A 線重大偶發事件通報成立"));
  // Manual review shows in all four outputs when occurrence is blank (insurer)
  const mr = run({ occur: "", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("manual review: screen line", mr.L.a2.cutoff.includes("需人工覆核"));
  check("manual review: script", mr.OUT.script.includes("需人工覆核") && mr.OUT.script.includes("可能晚於實際期限"));
  check("manual review: memo", mr.OUT.memo.includes("需人工覆核") && mr.OUT.memo.includes("可能晚於實際期限"));
  check("manual review: record", mr.OUT.record.includes("事件發生時間：不明，需人工覆核"));
  const mb = run({ sector: "bank", report: "", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("bank blank notice time: script and memo flag it", mb.OUT.script.includes("需人工覆核") && mb.OUT.memo.includes("需人工覆核"));
  // C line independent
  const cn = run({ pd: "no", major: false, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("C off when no compromise established", cn.L.c.off === true && cn.OUT.memo.includes("C 線不適用") && cn.OUT.record.includes("已查明沒有個資受侵害"));
  const cp = run({ pd: "pending", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("C pending", cp.L.c.text.includes("尚待查明") && cp.OUT.memo.includes("C 線待查明"));
  check("memo section 2 does not say C is handled immediately when pending or none", cp.OUT.memo.includes("C 線個資侵害待查明；若符合個資法第 12 條要件，查明後即時通知當事人") && cn.OUT.memo.includes("C 線已查明沒有個資侵害，不適用") && !/C 線當事人通知即時辦理/.test(cp.OUT.memo + cn.OUT.memo));
  check("pd required", run({ pd: "", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" }).miss.length === 1);
  check("major with pd=no is a conflict", run({ pd: "no", major: true, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" }).miss.length === 1);
  // B wording consistent
  const bz = run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("B assumption in record and memo (zh)", bz.OUT.record.includes("須經法遵確認") && bz.OUT.memo.includes("起算點須經法遵確認"));
  const be = run({ lang: "en", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("B assumption in record and memo (en)", /Provisional due time/.test(be.OUT.record) && /provisional: 72 hours/.test(be.OUT.memo), be.OUT.record.split("\n").filter(l => /due/i.test(l)).join("|"));
  check("B not major wording", run({ major: false, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" }).L.b.text.includes("尚未認定"));
  // Stale output
  const st = run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("output exists before edit", !!st.OUT.script);
  st.ctx.document.__fire = null;
  st.ctx.document.l.change({ target: {} });
  check("edit voids earlier output", vm.runInContext("OUT.script", st.ctx) === "" && vm.runInContext("OUT.memo", st.ctx) === "");
  // Number fields
  check("full-width digits accepted", run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", count: "１２" }).v.count === "12");
  check("decimal count rejected", run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", count: "1.5" }).miss.length === 1);
  check("negative count rejected", run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", count: "-1" }).miss.length === 1);
  // Extra holiday / make-up workday conflict
  const ex = run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", extra: "2026-12-14\n2026-12-14 班" });
  check("same day as holiday and workday rejected", ex.miss.length === 1, ex.miss.join("|"));
  // Bank recipients
  const bk = run({ sector: "bank", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("bank: deposit insurer not presumed", bk.L.a1.text.includes("非第 9 款") && bk.L.a1.text.includes("未確定請人工判定") && !/與中央存款保險公司/.test(bk.L.a1.text));
  check("bank note lists mainland China bank branches", vm.runInContext("T().linesNote", bk.ctx).includes("大陸地區銀行在臺分行"));

  // ===== v2.3 additions =====
  const hasUndef = (r) => /undefined/.test(r.OUT.script + r.OUT.record + r.OUT.memo);
  for (const lang of ["zh", "en"]) {
    for (const sector of ["ins", "bank"]) {
      const base = { lang, sector, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", report: "2026-12-07T10:00", occur: "2026-12-07T08:00" };
      const pend = run({ ...base, harm: sector === "bank" ? "pending" : "yes", impact: sector === "bank" ? "" : "pending" });
      check(`v2.3 ${lang}/${sector}: no 'undefined' when A pending`, !hasUndef(pend), "");
      check(`v2.3 ${lang}/${sector}: pending mark in memo A1/A2 and script`, (pend.OUT.memo.match(/保守試算|conservative estimate/g) || []).length >= 3 && /保守試算|conservative/.test(pend.OUT.script), "");
      check(`v2.3 ${lang}/${sector}: pending memo has no completed/not completed status`, !/已／未於 30 分鐘內完成|completed \/ not completed within 30 minutes/.test(pend.OUT.memo), "");
      check(`v2.3 ${lang}/${sector}: pending script follow-up is conditional`, /若 A 線成立|If line A applies/.test(pend.OUT.script), "");
      const yes = run({ ...base, harm: "yes", impact: "yes" });
      check(`v2.3 ${lang}/${sector}: on state no 'undefined'`, !hasUndef(yes), "");
    }
  }
  // Bank item 7 wording
  const bz7 = run({ sector: "bank", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("v2.3 bank harm field names item 7 and security incident (zh)", /資通安全事件/.test(vm.runInContext("T().harm", bz7.ctx)) && /第 2 點第 1 項第 7 款/.test(vm.runInContext("T().harm", bz7.ctx)));
  const be7b = run({ sector: "bank", lang: "en", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("v2.3 bank harm field names item 7 (en)", /information security incident/.test(vm.runInContext("T().harm", be7b.ctx)) && /item 7/.test(vm.runInContext("T().harm", be7b.ctx)));
  const bno = run({ sector: "bank", harm: "no", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("v2.3 bank harm=no: memo says item 7 not met and does not conclude no report", /第 7 款不成立|第 7 款未成立/.test(bno.OUT.memo + bno.OUT.script) && !/免通報結論/.test(bno.OUT.memo));
  // Central Bank / CDIC conditions in memo
  for (const lang of ["zh", "en"]) {
    const b = run({ sector: "bank", lang, harm: "yes", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
    check(`v2.3 bank memo carries 'not item 9' and CDIC limit (${lang})`, lang === "zh" ? /非第 9 款/.test(b.OUT.memo) && /第 3 點第（三）款所列機構/.test(b.OUT.memo) : /other than item 9/.test(b.OUT.memo) && /listed in point 3\(3\)/.test(b.OUT.memo), "");
    check(`v2.3 bank A1 line carries 'not item 9' condition (${lang})`, lang === "zh" ? /非第 9 款/.test(b.L.a1.text) : /other than item 9/.test(b.L.a1.text), "");
  }
  // B linkage, three states
  for (const lang of ["zh", "en"]) {
    const base = { lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" };
    const bOn = run({ ...base, major: true, pd: "yes" });
    const bPend = run({ ...base, major: false, pd: "pending" });
    const bYesU = run({ ...base, major: false, pd: "yes" });
    const bNa = run({ ...base, major: false, pd: "no" });
    check(`v2.3 B (${lang}): ticked is on, no estimate mark`, bOn.L.b.off !== true && !/保守試算|conservative estimate/.test(bOn.L.b.cutoff));
    for (const [nm, r] of [["pending", bPend], ["yes unticked", bYesU]]) {
      check(`v2.3 B (${lang}) ${nm}: estimate shown with not-triggered label`, /2026-12-10 09:00/.test(r.L.b.cutoff) && /保守試算|conservative estimate/.test(r.L.b.cutoff), r.L.b.cutoff);
      check(`v2.3 B (${lang}) ${nm}: memo never says not activated / 未成立`, !/未成立|not activated/.test(r.OUT.memo), "");
      check(`v2.3 B (${lang}) ${nm}: memo says not recorded as notified, not exempt`, /不代表免報|does not mean no report/.test(r.OUT.memo), "");
      check(`v2.3 B (${lang}) ${nm}: record has conservative estimate`, /保守試算|Conservative estimate/.test(r.OUT.record), "");
    }
    check(`v2.3 B (${lang}) pd=no: not applicable, no estimate`, bNa.L.b.off === true && !/20\d\d-/.test(bNa.L.b.cutoff) && /不適用|not applicable/i.test(bNa.L.b.text), bNa.L.b.cutoff + "|" + bNa.L.b.text);
    check(`v2.3 B (${lang}) pd=no: memo and record say not applicable`, /不適用|not applicable/i.test(bNa.OUT.memo) && !/保守試算|onservative estimate/.test(bNa.OUT.memo.split("\n").filter(l => /72|B 線|line B/i.test(l)).join("")), "");
    const bad = run({ ...base, major: true, pd: "no" });
    check(`v2.3 B (${lang}) ticked with pd=no is rejected`, bad.miss.length === 1, bad.miss.join("|"));
    check(`v2.3 (${lang}) field text does not call discovery the legal start`, !/within 72 hours of discovery|自發現時間起算$/.test(vm.runInContext("T().major_def", bOn.ctx)), "");
  }
  // C line, three states across screen, memo, record
  for (const lang of ["zh", "en"]) {
    const base = { lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" };
    const cP = run({ ...base, pd: "pending", major: false });
    const cN = run({ ...base, pd: "no", major: false });
    const cY = run({ ...base, pd: "yes", major: true });
    check(`v2.3 C (${lang}) pending: no immediate deadline on screen`, cP.L.c.cutoff !== vm.runInContext("T().lines.instant", cP.ctx) && /查明|established/.test(cP.L.c.cutoff), cP.L.c.cutoff);
    check(`v2.3 C (${lang}) pending: memo status line is conditional`, /查明後即時通知當事人|once established/.test(cP.OUT.memo) && !/當事人通知即時辦理|data subject notice handled immediately/.test(cP.OUT.memo), "");
    check(`v2.3 C (${lang}) pending: record says not yet notified, conditional`, !/尚未通知|Not yet notified/.test(cP.OUT.record) && /第 12 條|Article 12/.test(cP.OUT.record), "");
    check(`v2.3 C (${lang}) no: record notify section not applicable`, /不適用|Not applicable/.test(cN.OUT.record) && !/擬採通知當事人之時間及方式[\s\S]{0,40}時間：即時/.test(cN.OUT.record) && !/Timing: immediately/.test(cN.OUT.record), "");
    check(`v2.3 C (${lang}) no: memo says not applicable`, /不適用|not applicable/.test(cN.OUT.memo), "");
    check(`v2.3 C (${lang}) yes: record keeps immediate notice`, /第 12 條要件|Article 12 conditions/.test(cY.OUT.record) && /實際通知時間|Actual notice time/.test(cY.OUT.record), "");
    check(`v2.3 C (${lang}) pd_def cites the Article 12 breach condition and sector rule`, lang === "zh" ? /違反本法規定/.test(vm.runInContext("T().pd_def", cP.ctx)) && /第 6 條第 1 項第 1 款/.test(vm.runInContext("T().pd_def", cP.ctx)) : /breach of the Act/.test(vm.runInContext("T().pd_def", cP.ctx)) && /Article 6\(1\)\(1\)/.test(vm.runInContext("T().pd_def", cP.ctx)), "");
  }
  for (const lang of ["zh", "en"]) {
    const p = run({ lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", impact: "pending", harm: "yes", major: false, pd: "pending" });
    check(`v2.3 (${lang}) ins pending: A1 note is conditional, not 'must'`, /若 A 線成立|If line A applies/.test(p.L.a1.note) && !/^客戶權益受損，須於|^Customer rights harmed/.test(p.L.a1.note), p.L.a1.note);
    check(`v2.3 (${lang}) pending B estimate has the mark once in memo`, (p.OUT.memo.split("\n").filter(l => /72|B 線|line B|\(c\) Line B|（三）B/.test(l) && /2026-12-10/.test(l)).join("").match(/保守試算|conservative estimate/g) || []).length === 1, "");
  }
  check("v2.8 footer version", /v2\.8/.test(html) && !/v2\.7/.test(html));

  // ===== v2.4 additions =====
  for (const lang of ["zh", "en"]) {
    const base = { lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", report: "2026-12-07T10:00", occur: "2026-12-07T08:00" };
    // Insurer: two thresholds judged separately
    const i1 = run({ ...base, impact: "pending", harm: "no" });
    check(`v2.4 (${lang}) ins impact=pending harm=no: memo does not promise 30 minutes`, !/30 分鐘內完成|within 30 minutes of confirmation/.test(i1.OUT.memo.split("\n").filter(l => /通報情形|Notification status/.test(l)).join("")), i1.OUT.memo.split("\n").filter(l => /通報情形|Notification status/.test(l)).join("|"));
    const i2 = run({ ...base, impact: "yes", harm: "pending" });
    const l4 = i2.OUT.memo.split("\n").filter(l => /（一）A 線電話|\(a\) Line A telephone/.test(l)).join("");
    check(`v2.4 (${lang}) ins impact=yes harm=pending: A1 date in memo marked conservative`, /保守試算|conservative estimate/.test(l4), l4);
    check(`v2.4 (${lang}) ins impact=yes harm=pending: phone status pending, not completed/not`, /待評估|pending assessment/.test(i2.OUT.memo) && !/已／未於 30 分鐘內完成|completed \/ not completed/.test(i2.OUT.memo), "");
    check(`v2.4 (${lang}) ins impact=yes harm=pending: script has pending note`, /A 線適用性待評估|Line A applicability is pending/.test(i2.OUT.script), "");
    const i3 = run({ ...base, impact: "yes", harm: "yes" });
    check(`v2.4 (${lang}) ins yes/yes: no conservative marks, status shown`, !/保守試算|conservative estimate/.test(i3.OUT.memo.split("\n").filter(l => /（一）A 線電話|\(a\) Line A telephone/.test(l)).join("")) && /已／未於 30 分鐘內完成|completed \/ not completed/.test(i3.OUT.memo), "");
    // Bank: do not fill in unconfirmed reasons
    for (const harm of ["no", "pending"]) {
      const b = run({ ...base, sector: "bank", harm });
      const all = b.OUT.script + b.OUT.record + b.OUT.memo + JSON.stringify(b.L);
      check(`v2.4 (${lang}) bank harm=${harm}: no unconfirmed reason written as fact`, !/未造成客戶權益受損|neither harmed customer rights|The information security incident neither/.test(all) && (harm === "pending" ? !/^.*（七）發生資通安全事件（/.test(b.OUT.script) : true), "");
      check(`v2.4 (${lang}) bank harm=${harm}: category says conditions unconfirmed`, /整體要件|overall conditions/.test(b.OUT.script + b.OUT.memo), "");
    }
    const bn = run({ ...base, sector: "bank", harm: "no" });
    check(`v2.4 (${lang}) bank harm=no: A2 and memo say other items for manual decision, not flatly not applicable`, /其他款|other items/.test(bn.L.a2.text) && /其他款|other items/.test(bn.OUT.memo) && !/不適用（A 線不成立）|not applicable \(line A does not arise\)/.test(bn.OUT.memo), bn.L.a2.text);
    // Item 9 wording
    const b9 = run({ ...base, sector: "bank", harm: "yes" });
    const linesNote = vm.runInContext("T().linesNote", b9.ctx);
    check(`v2.4 (${lang}) item 9 text covers fines of NT$1 million and risk of sanction (screen note and memo)`, lang === "zh" ? /100 萬元以上罰鍰/.test(linesNote + b9.OUT.memo) && /有受重大處分之虞/.test(linesNote) && /有受重大處分之虞/.test(b9.OUT.memo) : /NT\$1 million/.test(linesNote + b9.OUT.memo) && /at risk of material sanction/.test(linesNote) && /at risk of material sanction/.test(b9.OUT.memo), "");
    // B: two meanings of discovery
    const bo = run({ ...base, major: true, pd: "yes" });
    const bp = run({ ...base, major: false, pd: "pending" });
    check(`v2.4 (${lang}) B: record keeps the official field wording about the leak`, lang === "zh" ? /是否於發現個資外洩後 72 小時通報本會/.test(bo.OUT.record) : /discovering the personal data leak/.test(bo.OUT.record), "");
    check(`v2.4 (${lang}) B: incident discovery time is labelled as a stand-in that may differ`, (lang === "zh" ? /不一定等於|不一定相同/ : /may differ/).test(bo.OUT.record) && (lang === "zh" ? /不一定等於/ : /may differ/).test(bo.OUT.memo) && (lang === "zh" ? /不一定等於/ : /may differ/).test(bp.OUT.record), "");
    check(`v2.4 (${lang}) B: field text says conservative estimate, not 'not timed'`, !/is not timed|暫不計時/.test(vm.runInContext("T().major_def", bo.ctx)), "");
    // C: three separate things
    const cy = run({ ...base, pd: "yes", major: true });
    const cpd = run({ ...base, pd: "pending", major: false });
    for (const [nm, r] of [["yes", cy], ["pending", cpd]]) {
      check(`v2.4 (${lang}) C ${nm}: memo and record state the Article 12 condition and leave notice status blank`, (lang === "zh" ? /第 12 條要件/ : /Article 12 conditions/).test(r.OUT.memo) && (lang === "zh" ? /第 12 條要件/ : /Article 12 conditions/).test(r.OUT.record) && /〔請填列〕|\[complete\]/.test(r.OUT.memo), "");
      check(`v2.4 (${lang}) C ${nm}: nothing says the notice was already given or has no condition`, !/當事人通知即時辦理|handled immediately|尚未通知|Not yet notified|須通知當事人；$/.test(r.OUT.memo + r.OUT.record), "");
    }
    check(`v2.4 (${lang}) C yes: on-screen text keeps the Article 12 condition`, (lang === "zh" ? /第 12 條要件/ : /Article 12 condition/).test(cy.L.c.text), cy.L.c.text);
  }

  // ===== v2.5 additions =====
  const keyLines = (r) => r.OUT.memo.split("\n").filter(l => /（一）A 線電話|\(a\) Line A telephone/.test(l)).join("");
  for (const lang of ["zh", "en"]) {
    const base = { lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", report: "2026-12-07T10:00", occur: "2026-12-07T08:00" };
    const n1 = run({ ...base, impact: "no", harm: "pending" });
    check(`v2.5 (${lang}) ins impact=no harm=pending: A1 off, no conservative mark or pending note`, n1.L.a1.off === true && !/保守試算|conservative estimate/.test(keyLines(n1)) && !/適用性待評估|applicability is pending/.test(n1.OUT.script + keyLines(n1)), keyLines(n1));
    check(`v2.5 (${lang}) ins impact=no harm=pending: harm assessment fact is kept`, new RegExp(lang === "zh" ? "評估中" : "Under assessment").test(n1.OUT.memo), "");
    check(`v2.5 (${lang}) ins impact=no harm=pending: a1pend false`, n1.L.a1pend === false);
    check(`v2.5 (${lang}) ins impact=pending harm=pending: a1pend true`, run({ ...base, impact: "pending", harm: "pending" }).L.a1pend === true);
    check(`v2.5 (${lang}) ins impact=yes harm=pending: a1pend true`, run({ ...base, impact: "yes", harm: "pending" }).L.a1pend === true);
    check(`v2.5 (${lang}) bank harm=no: a1pend false`, run({ ...base, sector: "bank", harm: "no" }).L.a1pend === false);
    const lk = run({ ...base, major: true, pd: "yes", leak: "2026-12-07T14:00" });
    const nl = run({ ...base, major: true, pd: "yes" });
    check(`v2.5 (${lang}) B uses leak time when given (+72h from 14:00)`, /2026-12-10 14:00/.test(lk.L.b.cutoff) && lk.L.b.leakKnown === true, lk.L.b.cutoff);
    check(`v2.5 (${lang}) B falls back to incident time and says provisional`, /2026-12-10 09:00/.test(nl.L.b.cutoff) && nl.L.b.leakKnown === false && (lang === "zh" ? /暫估|暫以事件發現時間代入/ : /provisional|stand-in/).test(nl.L.b.note), nl.L.b.note);
    check(`v2.5 (${lang}) with leak time: record shows it, no stand-in wording`, (lang === "zh" ? /發現個資外洩時間：2026-12-07 14:00/ : /leak discovered at: 2026-12-07 14:00/).test(lk.OUT.record) && !/不一定等於|may differ|stand-in|暫以事件發現時間/.test(lk.OUT.record + lk.OUT.memo.split("\n").filter(l => /B 線|Line B/.test(l)).join("")), "");
    check(`v2.5 (${lang}) without leak time: stand-in labelled provisional`, (lang === "zh" ? /暫估|不一定等於/ : /Provisional|may differ/).test(nl.OUT.record) && (lang === "zh" ? /不一定等於/ : /may differ/).test(nl.OUT.memo), "");
    const lp = run({ ...base, major: false, pd: "pending", leak: "2026-12-07T14:00" });
    check(`v2.5 (${lang}) pending-B estimate counts from leak time`, /2026-12-10 14:00/.test(lp.L.b.cutoff) && /保守試算|conservative estimate/.test(lp.L.b.cutoff), lp.L.b.cutoff);
    const bad = run({ ...base, major: true, pd: "yes", leak: "2026-12-07T07:00" });
    check(`v2.5 (${lang}) leak time earlier than occurrence is rejected`, bad.miss.length === 1, bad.miss.join("|"));
    check(`v2.5 (${lang}) field label exists`, /附件|annex/.test(vm.runInContext("T().leak", lk.ctx)));
  }

  // ===== v2.6 additions =====
  for (const lang of ["zh", "en"]) {
    const base = { lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", report: "2026-12-07T10:00", occur: "2026-12-07T08:00" };
    const bp = run({ ...base, sector: "bank", harm: "pending" });
    check(`v2.6 (${lang}) bank harm=pending: A2 screen note says item 7 still to be decided`, /第 7 款|Item 7/.test(bp.L.a2.note) && (lang === "zh" ? /尚待判定/ : /still to be decided/).test(bp.L.a2.note), bp.L.a2.note);
    check(`v2.6 (${lang}) bank harm=pending: A1 note says whether it is a security incident is unconfirmed`, (lang === "zh" ? /是否為資通安全事件/ : /Whether this is an information security incident/).test(bp.L.a1.note), bp.L.a1.note);
    const by = run({ ...base, sector: "bank", harm: "yes" });
    check(`v2.6 (${lang}) bank harm=yes: no item 7 pending note on A2`, !/尚待判定|still to be decided/.test(by.L.a2.note));
    const b9 = run({ ...base, sector: "bank", harm: "yes" });
    const t9 = vm.runInContext("T().linesNote", b9.ctx) + b9.OUT.memo;
    check(`v2.6 (${lang}) item 9 text names head office as the source and the local authority for both limbs`, lang === "zh" ? /總行獲知/.test(t9) && (t9.match(/當地主管機關/g) || []).length >= 4 : /head office/.test(t9) && (t9.match(/local authority/g) || []).length >= 4, "");
    const lbl = vm.runInContext("T().leak", b9.ctx);
    check(`v2.6 (${lang}) leak field not called an official form field; says annex has no separate field`, !/official record form field|官方紀錄表欄位/.test(lbl) && (lang === "zh" ? /附件沒有獨立欄位/ : /no separate field/).test(lbl), lbl);
    check(`v2.6 (${lang}) major_def says the field is used, blank means stand-in`, (lang === "zh" ? /「發現個資外洩時間」欄位/ : /leak discovery time field/).test(vm.runInContext("T().major_def", b9.ctx)), "");
    const pn = run({ ...base, major: false, pd: "pending" });
    check(`v2.6 (${lang}) pending B, leak blank: memo says incident time is a stand-in`, (lang === "zh" ? /暫以事件發現時間代入/ : /stand-in/).test(pn.OUT.memo.split("\n").filter(l => /B 線|Line B/.test(l)).join("")), "");
    const pl = run({ ...base, major: false, pd: "pending", leak: "2026-12-07T14:00" });
    check(`v2.6 (${lang}) pending B, leak entered: memo has no stand-in wording`, !/暫以事件發現時間代入|stand-in/.test(pl.OUT.memo.split("\n").filter(l => /B 線|Line B/.test(l)).join("")), "");
    const cy = run({ ...base, pd: "yes", major: true });
    check(`v2.6 (${lang}) C yes: screen deadline keeps the Article 12 condition`, (lang === "zh" ? /符合第 12 條要件時/ : /Article 12 conditions are met/).test(cy.L.c.cutoff), cy.L.c.cutoff);
    const pn2 = run({ ...base, major: false, pd: "no", leak: "2026-12-07T14:00" });
    check(`v2.6 (${lang}) pd=no with leak time: record omits the leak time line`, !/發現個資外洩時間：2026|leak discovered at: 2026/.test(pn2.OUT.record), "");
  }

  // ===== v2.7 additions =====
  for (const lang of ["zh", "en"]) {
    const base = { lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", report: "2026-12-07T10:00", occur: "2026-12-07T08:00" };
    const mk = /保守試算|conservative estimate/;
    for (const sector of ["bank", "ins"]) {
      const p = run({ ...base, sector, harm: sector === "bank" ? "pending" : "yes", impact: sector === "bank" ? "" : "pending" });
      check(`v2.7 (${lang}/${sector}) pending: A2 screen cutoff carries the estimate mark`, mk.test(p.L.a2.cutoff), p.L.a2.cutoff);
      check(`v2.7 (${lang}/${sector}) pending: A1 screen cutoff carries the estimate mark`, mk.test(p.L.a1.cutoff), p.L.a1.cutoff);
      const m4b = p.OUT.memo.split("\n").filter(l => /（二）A 線函報|\(b\) Line A written/.test(l)).join("");
      check(`v2.7 (${lang}/${sector}) pending: memo A2 date marked exactly once`, (m4b.match(/保守試算|conservative estimate/g) || []).length === 1, m4b);
      const sc = p.OUT.script.split("\n").filter(l => /將於|will follow|函報/.test(l)).join("");
      check(`v2.7 (${lang}/${sector}) pending: script follow-up date marked once`, (sc.match(/保守試算|conservative estimate/g) || []).length >= 1 && (sc.match(/（適用性待評估，保守試算，非已觸發）|\(applicability pending; conservative estimate, not triggered\)/g) || []).length <= 1, sc);
      const y = run({ ...base, sector, harm: "yes", impact: sector === "bank" ? "" : "yes" });
      check(`v2.7 (${lang}/${sector}) confirmed: no estimate mark on A1 or A2`, !mk.test(y.L.a1.cutoff) && !mk.test(y.L.a2.cutoff), y.L.a2.cutoff);
    }
    const i1 = run({ ...base, impact: "pending", harm: "no" });
    const st = i1.OUT.memo.split("\n").filter(l => /通報情形|Notification status/.test(l)).join("");
    check(`v2.7 (${lang}) ins impact=pending harm=no: status says prompt notice rests on major-event premise, pending`, /以屬重大偶發事件為前提|premise that it is a major incidental event/.test(st), st);
    const i2 = run({ ...base, impact: "yes", harm: "no" });
    check(`v2.7 (${lang}) ins impact=yes harm=no: plain prompt status`, !/前提|premise/.test(i2.OUT.memo.split("\n").filter(l => /通報情形|Notification status/.test(l)).join("")));
    const lp = run({ ...base, major: false, pd: "pending", leak: "2026-12-07T14:00" });
    const l4 = lp.OUT.memo.split("\n").filter(l => /B 線|Line B/.test(l)).join("");
    check(`v2.7 (${lang}) pending B with leak time: memo names the leak time as the start`, /自填列之發現個資外洩時間起算|counted from the personal data leak discovery time entered/.test(l4), l4);
    const nl = run({ ...base, major: false, pd: "no", leak: "2026-12-07T07:00" });
    check(`v2.7 (${lang}) pd=no with an early leak time: not blocked`, nl.miss.length === 0, nl.miss.join("|"));
    const ny = run({ ...base, major: true, pd: "yes", leak: "2026-12-07T07:00" });
    check(`v2.7 (${lang}) pd=yes with an early leak time: still blocked`, ny.miss.length === 1, ny.miss.join("|"));
    const ci = run({ ...base, pd: "yes", major: true });
    check(`v2.7 (${lang}) record: no website notice in the examples; public means only when individual notice costs too much`, !/官網公告|website notice/.test(ci.OUT.record) && (lang === "zh" ? /需費過鉅/ : /cost too much/).test(ci.OUT.record) && /22/.test(ci.OUT.record), "");
  }
  // ===== v2.8 oracle matrix: independent expected values vs RENDERED text =====
  {
    const pad = (n) => String(n).padStart(2, "0");
    const WD = { zh: ["日", "一", "二", "三", "四", "五", "六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
    const dtS = (d, lang) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const dtW = (d, lang) => dtS(d) + (lang === "zh" ? `（週${WD.zh[d.getDay()]}）` : ` (${WD.en[d.getDay()]})`);
    const dayS = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const un = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    const cnt = (s, sub) => s.split(sub).length - 1;
    const LIT = {
      zh: { na: "不適用", fast: "儘速（無明訂分鐘數）", fastCond: "若認定為重大偶發事件：儘速（無明訂分鐘數）",
        aMark: "（適用性待評估，保守試算，非已觸發）", bMark: "（重大性尚未認定，保守試算，非已觸發；起點須經法遵確認）",
        cYes: "符合第 12 條要件時，查明後即時", cPend: "待查明（查明後即時，現無截止時刻）",
        a2suf: (d) => `（週${WD.zh[d.getDay()]}，當日截止，條文未訂時刻）`, manual: /需人工覆核/, trig: "非已觸發",
        uncond: "法規要求「儘速」電話通報", cond: "若認定為重大偶發事件", premise: "以屬重大偶發事件為前提", done30: "已／未於 30 分鐘內完成",
        leakPh: "發現個資外洩時間", foundPh: "事件發現時間", notEntered: "未填", entered: "您填的", stand: "代入",
        statusRe: /^（二）通報情形：/, m4a: /A 線電話通報（/, m4b: /A 線函報詳細資料：/, m4c: /B 線重大個資事故通報（金管會）：/,
        kindLine: "事件發生種類：", totalLine: "個資侵害之總筆數（大約）：", hold: "個資侵害狀態為「", notifyNo: "不適用（已查明沒有個資受侵害）", actual: "實際通知時間", leakLine: "發現個資外洩時間：",
        web: /官網公告/, rec72: /^是否於發現個資外洩後 72 小時/, kindLeak: "洩漏", deadline: "通報時限：" },
      en: { na: "Not applicable", fast: "Prompt (no fixed minutes)", fastCond: "If decided to be a major incidental event: prompt (no fixed minutes)",
        aMark: " (applicability pending; conservative estimate, not triggered)", bMark: " (major status not yet assessed; conservative estimate, not triggered; starting point to be confirmed with compliance)",
        cYes: "Immediate once established, if the Article 12 conditions are met", cPend: "To be established (immediate once established; no deadline yet)",
        a2suf: (d) => ` (${WD.en[d.getDay()]}, end of day; the rule sets no time of day)`, manual: /manual review needed/, trig: "not triggered",
        uncond: "The rules require prompt telephone notification", cond: "decided to be a major incidental event", premise: "premise that it is a major incidental event", done30: "completed / not completed within 30 minutes",
        leakPh: "personal data leak discovery time", foundPh: "incident discovery time", notEntered: "not entered", entered: "you entered", stand: "stand-in",
        statusRe: /^\(b\) Notification status: /, m4a: /Line A telephone notification \(/, m4b: /Line A written report: /, m4c: /Line B major personal data incident notification \(FSC\): /,
        kindLine: "Type of incident: ", totalLine: "Approximate number of personal data records infringed: ", hold: "Personal data compromise status is \"", notifyNo: "Not applicable (established that no personal data was compromised)", actual: "Actual notice time", leakLine: "Personal data leak discovered at: ",
        web: /website notice/i, rec72: /^Notified to the FSC within 72 hours/, kindLeak: "Leak", deadline: "Notification deadline: " }
    };
    const FOUND = new Date(2026, 11, 7, 9, 0), CONF = new Date(2026, 11, 7, 9, 30), OCC = new Date(2026, 11, 2, 10, 0), REP = new Date(2026, 11, 9, 10, 0);
    const LEAKV = new Date(2026, 11, 7, 14, 0);
    const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const LEAKS = { blank: "", valid: iso(LEAKV), early: "2026-12-01T00:00" };
    const A2DATE = { insOcc: "2026-12-11", insNo: "2026-12-16", bankRep: "2026-12-18", bankNo: "2026-12-16" };
    const viol = {}; let combos = 0, blockedSeen = 0, blockedExp = 0, rendered = 0;
    const note = (k, d) => { (viol[k] = viol[k] || []).push(d); };
    const combosList = [];
    for (const lang of ["zh", "en"]) for (const sector of ["ins", "bank"])
      for (const harm of ["yes", "no", "pending"]) for (const impact of (sector === "ins" ? ["yes", "no", "pending"] : [""]))
        for (const occurSet of [false, true]) for (const repSet of (sector === "bank" ? [false, true] : [false]))
          for (const pd of ["yes", "no", "pending"]) for (const major of [true, false]) for (const leak of ["blank", "valid", "early"])
            combosList.push({ lang, sector, harm, impact, occurSet, repSet, pd, major, leak });
    for (const c of combosList) {
      combos++;
      const { lang, sector, harm, impact, occurSet, repSet, pd, major, leak } = c, X = LIT[lang];
      const tag = `${lang}/${sector}/h=${harm}/i=${impact || "-"}/occ=${occurSet}/rep=${repSet}/pd=${pd}/maj=${major}/leak=${leak}`;
      const r = run({ lang, sector, harm, impact, pd, major, leak: LEAKS[leak], found: iso(FOUND), confirm: iso(CONF), occur: occurSet ? iso(OCC) : "", report: repSet ? iso(REP) : "", type: X.kindLeak, ng: "5", ns: "0" });
      // ---- blocking oracle
      const expBlock = (pd === "no" && major) || (leak === "early" && occurSet && pd !== "no");
      if (expBlock) blockedExp++;
      if (!!r.miss.length !== expBlock) { note("B1 block decision wrong", tag + " miss=" + r.miss.join("|")); continue; }
      if (expBlock) {
        blockedSeen++;
        vm.runInContext("generate()", r.ctx);
        const O = vm.runInContext("OUT", r.ctx);
        if (O.script || O.record || O.memo) note("B2 blocked combo still produced drafts", tag);
        if (r.el("alert").hidden === true) note("B3 blocked combo shows no alert", tag);
        if (pd === "no" && major && !r.miss.some((m) => (lang === "zh" ? /矛盾/ : /contradicts/).test(m))) note("B4 wrong block reason", tag);
        continue;
      }
      rendered++;
      const lines = [...un(r.els.lines.innerHTML).matchAll(/<div class="line[^"]*"><p class="ln">([\s\S]*?)<\/p><p class="lt">([\s\S]*?)<\/p><p class="lc">([\s\S]*?)<\/p>(?:<p class="lnote">([\s\S]*?)<\/p>)?<\/div>/g)]
        .map((m) => ({ name: m[1], text: m[2], lc: m[3], note: m[4] || "" }));
      if (lines.length !== 4) { note("S0 screen has not 4 cards", tag); continue; }
      const [cA1, cA2, cB, cC] = lines;
      const S = r.OUT.script, R = r.OUT.record, M = r.OUT.memo;
      const memoL = M.split("\n"), recL = R.split("\n");
      const mline = (re) => memoL.find((l) => re.test(l.trim())) || "";
      const rline = (re) => recL.find((l) => re.test(l)) || "";
      const all = S + R + M + lines.map((x) => x.text + x.lc + x.note).join("");
      // ---- oracle A
      const aOff = sector === "ins" ? impact === "no" : harm === "no";
      const aPendSt = !aOff && (sector === "ins" ? impact === "pending" : harm === "pending");
      const a1pend = !aOff && (aPendSt || harm === "pending");
      let eA1;
      if (aOff) eA1 = X.na;
      else if (harm === "no") eA1 = (sector === "ins" && impact === "pending") ? X.fastCond : X.fast;
      else eA1 = dtW(new Date(CONF.getTime() + 30 * 60000), lang) + (a1pend ? X.aMark : "");
      if (cA1.lc !== eA1) note("A1 screen cutoff", `${tag} exp=${eA1} got=${cA1.lc}`);
      const m4a = mline(X.m4a); if (!m4a.endsWith(eA1)) note("A1 memo cutoff", `${tag} exp=${eA1} got=${m4a}`);
      const sdl = S.split("\n").find((l) => l.startsWith(X.deadline)) || ""; if (sdl !== X.deadline + eA1) note("A1 script cutoff", `${tag} exp=${eA1} got=${sdl}`);
      // A2
      let a2d, a2base;
      if (sector === "ins") { a2d = occurSet ? A2DATE.insOcc : A2DATE.insNo; a2base = occurSet; } else { a2d = repSet ? A2DATE.bankRep : A2DATE.bankNo; a2base = repSet; }
      const a2dt = new Date(a2d + "T12:00:00"); const wantMark = aPendSt ? 1 : 0;
      if (aOff) { if (cA2.lc !== X.na) note("A2 screen off", `${tag} got=${cA2.lc}`); }
      else {
        const pre = a2d + X.a2suf(a2dt);
        if (!cA2.lc.startsWith(pre)) note("A2 screen date", `${tag} exp=${pre} got=${cA2.lc}`);
        else {
          let rest = cA2.lc.slice(pre.length);
          const hasMark = cnt(rest, X.aMark);
          if (hasMark !== wantMark) note("A2 screen mark count", `${tag} want=${wantMark} got=${hasMark} :: ${cA2.lc}`);
          rest = rest.split(X.aMark).join("");
          const hasManual = X.manual.test(rest); if (hasManual === a2base) note("A2 screen manual flag", `${tag} base=${a2base} :: ${cA2.lc}`);
          rest = rest.replace(/（[^（）]*需人工覆核）| \([^()]*manual review needed\)/, "");
          if (rest !== "") note("A2 screen residue", `${tag} :: ${rest}`);
        }
        const m4b = mline(X.m4b); if (!m4b.includes(pre) || cnt(m4b, X.trig) !== wantMark) note("A2 memo date/mark", `${tag} want=${wantMark} :: ${m4b.slice(0, 160)}`);
      }
      if (aOff && (cnt(cA1.lc + cA2.lc, X.trig) || /\d\d:\d\d/.test(cA1.lc))) note("A off residue on screen", tag);
      // ---- wording rules (fast / 30 min) across surfaces
      const a1surf = { screenNote: cA1.note, script: S };
      for (const [k, t] of Object.entries(a1surf)) {
        if (aOff) continue;
        const hasUn = t.includes(X.uncond), hasCond = t.includes(X.cond);
        if (harm === "no" && sector === "ins" && impact === "pending") { if (hasUn || !hasCond) note("W1 impact pending: must be conditional", `${tag} ${k} un=${hasUn} cond=${hasCond}`); }
        else if (harm === "no") { if (!hasUn) note("W2 harm=no applicable: must state prompt rule", `${tag} ${k}`); }
        else if (hasUn) note("W3 prompt-only wording although harm is yes/pending", `${tag} ${k}`);
      }
      const st = mline(X.statusRe);
      const exp30 = harm === "yes" && !aOff && !aPendSt;
      if (st.includes(X.done30) !== exp30) note("W4 completed-in-30-min status", `${tag} exp=${exp30} :: ${st.slice(0, 120)}`);
      if (!aOff && harm === "no" && aPendSt && !st.includes(X.premise)) note("W5 memo premise missing", tag);
      if (!aOff && harm === "no" && !aPendSt && /30/.test(st.split(/；|;/)[0])) note("W6 30 min in prompt-only status", tag);
      // ---- oracle B
      const bBase = leak === "valid" ? LEAKV : leak === "early" ? new Date(2026, 11, 1, 0, 0) : FOUND;
      const bDt = dtW(new Date(bBase.getTime() + 72 * 3600000), lang);
      const bLeak = leak !== "blank";
      const m4c = mline(X.m4c);
      if (pd === "no") {
        if (cB.lc !== X.na) note("B screen pd=no", `${tag} got=${cB.lc}`);
        if (/\d{4}-\d\d-\d\d \d\d:\d\d/.test(cB.lc + cB.note + m4c) || cnt(m4c, X.trig)) note("B pd=no residue", tag);
        if (!m4c.includes(X.na)) note("B memo pd=no not n/a", `${tag} :: ${m4c}`);
        if (R.includes("2026-12-10") || R.includes(X.leakLine) || /72/.test(rline(X.rec72)) && /□是/.test(rline(X.rec72))) note("B record pd=no residue", tag);
      } else {
        const wantB = major ? bDt : bDt + X.bMark;
        if (cB.lc !== wantB) note("B screen cutoff/mark", `${tag} exp=${wantB} got=${cB.lc}`);
        if (!m4c.includes(bDt) || cnt(m4c, X.trig) !== (major ? 0 : 1)) note("B memo date/mark", `${tag} :: ${m4c.slice(0, 200)}`);
        // starting point named on all three surfaces
        const base = (t) => bLeak ? (t.includes(X.leakPh) && !t.includes(X.notEntered)) : (t.includes(X.foundPh) || t.includes(X.stand) || t.includes(X.notEntered));
        const baseT = bLeak ? X.leakPh : X.foundPh;
        if (!cB.note.includes(dtS(bBase))) note("B screen note names wrong/no start time", `${tag} want ${dtS(bBase)} :: ${cB.note.slice(0, 160)}`);
        if (bLeak ? !(cB.note.includes(X.leakPh)) || cB.note.includes(X.notEntered) : !(cB.note.includes(X.notEntered) && cB.note.includes(X.foundPh))) note("B screen note start field", `${tag} :: ${cB.note.slice(0, 200)}`);
        if (!m4c.includes(baseT) && !(major && !bLeak)) note("B memo start field", `${tag} :: ${m4c.slice(0, 200)}`);
        if (bLeak && m4c.includes(X.stand)) note("B memo stand-in with leak time", tag);
        const due = recL.filter((l) => l.includes(bDt));
        if (due.length !== 1) note("B record date lines", `${tag} n=${due.length}`);
        else if (!major && (cnt(due[0], X.trig) !== 1 || !due[0].includes(baseT))) note("B record mark/start", `${tag} :: ${due[0].slice(0, 160)}`);
        const leakRec = rline(new RegExp("^" + X.leakLine.replace(/[()]/g, "\\$&")));
        if (bLeak ? leakRec !== X.leakLine + dtW(bBase, lang) : leakRec !== "") note("B record leak line", `${tag} :: ${leakRec}`);
      }
      // ---- oracle C
      const eC = pd === "no" ? X.na : pd === "yes" ? X.cYes : X.cPend;
      if (cC.lc !== eC) note("C screen", `${tag} exp=${eC} got=${cC.lc}`);
      if (X.web.test(R + S + M)) note("C website notice listed", tag);
      const notifyI = recL.findIndex((l) => l.includes(X.actual));
      if (pd === "no") {
        if (notifyI >= 0 || !R.includes(X.notifyNo)) note("C record pd=no notify", tag);
        if (!M.split("\n").some((l) => l.includes(X.na) && /C/.test(l))) note("C memo pd=no", tag);
      } else {
        if (notifyI < 0 || R.includes(X.notifyNo)) note("C record notify timing", tag);
        const yesRe = lang === "zh" ? /已查明個資受侵害/ : /compromise established/, pendRe = lang === "zh" ? /待查明個資是否受侵害/ : /still being established/;
        const tl = recL[notifyI] || "";
        if (pd === "yes" ? !yesRe.test(tl) : (!pendRe.test(tl) || yesRe.test(tl))) note("C record timing wording vs pd", `${tag} :: ${tl.slice(0, 100)}`);
      }
      // ---- cross-field: record kind boxes vs compromise status
      const kl = rline(new RegExp("^" + X.kindLine)), tl2 = rline(new RegExp("^" + X.totalLine));
      const ticks = cnt(kl, "■"), ticksT = cnt(tl2, "■");
      if (pd === "yes") {
        if (!kl.includes("■" + X.kindLeak) || ticks !== 1) note("K1 pd=yes kind not ticked once", `${tag} :: ${kl}`);
        if (ticksT !== 1) note("K2 pd=yes totals ticks", `${tag} :: ${tl2}`);
        if (R.includes(X.hold)) note("K3 hold note with pd=yes", tag);
      } else {
        if (ticks !== 0 || ticksT !== 0) note("K4 ticked although compromise not established (pd=" + pd + ")", `${tag} :: ${kl} / ${tl2}`);
        if (!R.includes(X.hold) || !R.includes("「" + X.kindLeak + "」") && !R.includes('"' + X.kindLeak + '"')) note("K5 hold note missing", tag);
      }
      // ---- junk
      if (/undefined|NaN|\[object/.test(all)) note("J1 junk text", tag);
      if (lang === "en" && /[\u3400-\u9fff]/.test(all)) note("J2 CJK in English output", tag);
      if (all.includes("免" + "費") || /\bfree of charge\b/i.test(all)) note("J3 forbidden word", tag);
      // rendered pre equals OUT text
      const outHtml = un(r.els.output.innerHTML.replace(/<[^>]+>/g, ""));
      if (!outHtml.includes(S.split("\n")[3]) || !outHtml.includes(M.split("\n")[2])) note("J4 rendered docs missing text", tag);
    }
    const keys = Object.keys(viol);
    const nViol = keys.reduce((a, k) => a + viol[k].length, 0);
    const expectedCombos = 2 * (9 * 2 + 3 * 2 * 2) * 3 * 2 * 3;
    check(`oracle matrix: exactly ${expectedCombos} combinations`, combos === expectedCombos, `got ${combos}`);
    check(`oracle matrix: blocked combinations ${blockedExp} all verified blocked (${blockedSeen}), ${rendered} rendered`, blockedSeen === blockedExp && blockedSeen + rendered === combos, `exp ${blockedExp} seen ${blockedSeen} rendered ${rendered}`);
    check(`oracle matrix: 0 violations (${nViol} found)`, keys.length === 0, keys.map((k) => `${k} x${viol[k].length}: ${viol[k].slice(0, 2).join(" ;; ")}`).join("\n    "));
  }
  // Copy fallback reports failure honestly
  const cf = run({ found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  cf.ctx.document.__copyOk = false;
  vm.runInContext('fallbackCopy("x")', cf.ctx);
  check("copy failure is not reported as success", cf.el("toast").textContent === vm.runInContext("T().copyFail", cf.ctx), cf.el("toast").textContent);
  cf.ctx.document.__copyOk = true;
  vm.runInContext('fallbackCopy("x")', cf.ctx);
  check("copy success is reported", cf.el("toast").textContent === vm.runInContext("T().copied", cf.ctx));
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
