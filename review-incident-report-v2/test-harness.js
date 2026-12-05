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
    getElementById: el,
    querySelector(q) {
      if (q === "#f_harm input:checked") return els.__harm ? { value: els.__harm } : null;
      return null;
    },
    querySelectorAll() { return []; },
    createElement() { return { value: "", textContent: "" }; },
    documentElement: {}, body: { appendChild() {}, removeChild() {} }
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
  set("f_sys", "sys"); set("f_count", "10");
  set("f_status", vm.runInContext("T().statuses[0]", ctx)); set("f_summary", "s");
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
  check("record flags missing occurrence", rn.OUT.record.includes("事件發生時間未填"));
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
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
