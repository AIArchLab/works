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
  set("f_occur", o.occur); set("f_report", o.report); set("f_found", o.found); set("f_confirm", o.confirm);
  set("f_type", o.type || vm.runInContext("T().types[5]", ctx));
  set("f_sys", "sys"); set("f_count", o.count === undefined ? "10" : o.count);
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
  check("bank harm=no: A1 off", r.L.a1.off === true && r.L.a1.cutoff !== undefined && !/30/.test(r.L.a1.text), r.L.a1.text);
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
  check("bank script harm label", rb.OUT.script.includes("客戶權益受損或影響機構健全營運：是"), rb.OUT.script.split("\n").filter(l => l.includes("客戶權益")).join("|"));
  // 11/12/17
  check("A2 cutoff marks end-of-day assumption", r7.L.a2.cutoff.includes("條文未訂時刻"));
  check("insurer a1 target not restricted wording", !vm.runInContext("T().lines.a1target", r7.ctx).includes("僅適用"));
  check("content head wording", r7.OUT.script.includes("估計影響及金額"));
}
{
  const a = run({ sector: "bank", harm: "no", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("A off: script omits recipient and hotline", !a.OUT.script.includes("02-89691294") && a.OUT.script.includes("A 線不成立，若人工改判成立才適用"));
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
  check("C off when no compromise established", cn.L.c.off === true && cn.OUT.memo.includes("C 線不適用") && cn.OUT.record.includes("尚未查明有個資侵害"));
  const cp = run({ pd: "pending", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" });
  check("C pending", cp.L.c.text.includes("尚待查明") && cp.OUT.memo.includes("C 線待查明"));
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
  check("bank: deposit insurer not presumed", bk.L.a1.text.includes("請確認貴機構是否適用") && !/與中央存款保險公司/.test(bk.L.a1.text));
  check("bank note lists mainland China bank branches", vm.runInContext("T().linesNote", bk.ctx).includes("大陸地區銀行在臺分行"));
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
