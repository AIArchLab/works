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
    querySelectorAll(q) { if (q === ".lang button") { doc.__langBtns = doc.__langBtns || ["zh", "en"].map((lg) => ({ handlers: {}, getAttribute: (k) => (k === "data-lang" ? lg : null), setAttribute() {}, addEventListener(t, f) { this.handlers[t] = f; } })); return doc.__langBtns; } return []; },
    execCommand() { return doc.__copyOk === true; },
    createElement() { const e = { value: "", textContent: "", style: {}, select() {}, clicked: false, click() { e.clicked = true; } }; doc.__made = e; return e; },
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

let pass = 0, fail = 0, mutFirst = "";
// ===== Mutation self-test: node test-harness.js index.html --mutate =====
// Plants one deliberate defect at a time into a copy of the page. Every mutant must make this suite fail.
if (process.argv.includes("--mutate")) {
  const cp = require("child_process"), os = require("os"), path = require("path");
  const MUT = [
    // the three mutants Pie planted, plus the bank/insurer stand-in start point
    ["record panel not rendered", 'renderDoc("record", H[1], OUT.record)', '""'],
    ["alert text cleared", 'alertBox.innerHTML = T().missHead + "<ul>" + miss.map(function(m){ return "<li>" + esc(m) + "</li>"; }).join("") + "</ul>";', 'alertBox.innerHTML = "";'],
    ["deadline cards not cleared after block", '    emptyLines();\n    clearOut();\n    return;', '    clearOut();\n    return;'],
    ["bank A2 stand-in start = discovery instead of confirmation", "(isBank ? v.confirm : v.found)", "v.found"],
    ["insurer A2 stand-in start = confirmation instead of discovery", "(isBank ? v.confirm : v.found)", "v.confirm"],
    // constants and calculations
    ["30 minute rule becomes 31", "minuteRule: 30", "minuteRule: 31"],
    ["72 hour rule becomes 71", "hourRule: 72", "hourRule: 71"],
    ["7 business days becomes 6", "bizDays: 7", "bizDays: 6"],
    ["A1 counted from discovery, not confirmation", "a1.cutoff = fmt(addMin(v.confirm, CFG.minuteRule));\n    a1.note = L.a1urgent", "a1.cutoff = fmt(addMin(v.found, CFG.minuteRule));\n    a1.note = L.a1urgent"],
    ["B ignores the leak time", "var bBase = leakKnown ? v.leak : v.found;", "var bBase = v.found;"],
    ["weekday names shifted", 'var WK_ZH = ["日","一","二","三","四","五","六"];', 'var WK_ZH = ["一","二","三","四","五","六","日"];'],
    // estimate marks
    ["A2 estimate mark dropped", 'if (!out.a2.off && aState === "pending") out.a2.cutoff += L.pendMark;', ""],
    ["A1 estimate mark dropped", 'if (!out.a1.off && out.a1pend && v.harm !== "no") out.a1.cutoff += L.pendMark;', ""],
    ["B clarification mark dropped", '(v.pd === "pending" ? L.bClarMark : "")', '""'],
    // validation
    ["early leak time check inverted", "v.leak < v.occur)", "v.leak > v.occur)"],
    ["early leak time blocks pd=no", 'if (v.pd !== "no" && v.leak && !isNaN(v.leak.getTime()) && v.occur', "if (v.leak && !isNaN(v.leak.getTime()) && v.occur"],
    ["pd=no with major no longer blocked", 'if (v.pd === "no" && v.major) pb(', "if (false) pb("],
    ["confirmation before discovery no longer blocked", "v.confirm < v.found)", "false)"],
    ["count format check removed", 'if (v.pd === "yes" && v.nGeneral && !/^\\d{1,12}$/.test(v.nGeneral))', "if (false)"],
    ["bank report before confirmation no longer blocked", "v.report < v.confirm)", "false)"],
    ["discovery time no longer required", "if (!v.found || isNaN(v.found.getTime())) miss.push", "if (false) miss.push"],
    ["occurrence later than discovery no longer blocked", "v.occur > v.found)", "false)"],
    ["organisation no longer required", "if (!v.org) miss.push", "if (false) miss.push"],
    ["summary no longer required", "if (!v.summary) miss.push", "if (false) miss.push"],
    ["system no longer required", "if (!v.sys) miss.push", "if (false) miss.push"],
    ["status no longer required", "if (!v.status) miss.push", "if (false) miss.push"],
    ["incident type no longer required", "if (!v.type) miss.push", "if (false) miss.push"],
    ["personal data status no longer required", "if (!v.pd) pc(", "if (false) pc("],
    ["customer harm no longer required", "if (!v.harm) pa(", "if (false) pa("],
    ["people count format check removed", 'else if (!/^\\d{1,12}$/.test(v.count))', "else if (false)"],
    ["special count format check removed", 'if (v.pd === "yes" && v.nSpecial && !/^\\d{1,12}$/.test(v.nSpecial))', "if (false)"],
    ["extra holiday errors ignored", "if (v.extra && v.extra.bad.length) miss.push", "if (false) miss.push"],
    ["insurer impact no longer required", 'if (v.sector !== "bank" && !v.impact) pa(', "if (false) pa("],
    ["police sentence for pending state dropped", 'L.aState === "pending" ? D.ePolicePend', "false ? D.ePolicePend"],
    // content that no earlier rule reached
    ["insurer hotline digit changed", "0963-393-283", "0963-393-284"],
    ["bank hotline digit changed", "02-89691294", "02-89691295"],
    ["central bank phone changed", "02-23571433", "02-23571434"],
    ["deposit insurer mailbox changed", "mcr@cdic.gov.tw", "mcr@cdic.gov.tx"],
    ["bank online system code changed", "WB020W", "WB020X"],
    ["HTML escaping of & removed", '.replace(/&/g,"&amp;")', ""],
    ["HTML escaping of < removed", '.replace(/</g,"&lt;")', ""],
    ["English weekday names shifted", 'var WK_EN = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];', 'var WK_EN = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];'],
    ["official holiday 2026-09-28 changed", '"2026-09-28"', '"2026-09-29"'],
    ["download file names changed", 'names: { script:"電話通報腳本.txt"', 'names: { script:"x.txt"'],
    ["verification date changed", 'verified: "2026-12-05"', 'verified: "2026-12-04"'],
    ["disclaimer dropped from drafts", "o.push(D.disc);", ""],
    ["memo subject uses organisation, not system", 'D.memoSubject.replace("{s}", v.sys)', 'D.memoSubject.replace("{s}", v.org)'],
    ["memo shows discovery time as confirmation time", 'L.aBlk ? orPh("", D.ph) : fmt(v.confirm)', 'L.aBlk ? orPh("", D.ph) : fmt(v.found)'],
    ["affected people count not formatted", "o.push(\"   \" + D.m2a.replace(\"{n}\", nf(v.count)));", "o.push(\"   \" + D.m2a.replace(\"{n}\", v.count));"],
    ["record system line uses wrong count", 'D.r_sysline.replace("{s}", v.sys).replace("{n}", nf(v.count))', 'D.r_sysline.replace("{s}", v.sys).replace("{n}", v.count)'],
    ["status line dropped from record", 'o.push("   " + D.r_m4 + v.status);', ""],
    ["summary dropped from record", 'o.push("   " + v.summary);\n  o.push("   " + D.r_sysline', 'o.push("   ");\n  o.push("   " + D.r_sysline'],
    ["extra holidays ignored in A2", "bd = addBizDays(occurKnown ? baseT : (isBank ? v.confirm : v.found), CFG.bizDays, v.extra)", "bd = addBizDays(occurKnown ? baseT : (isBank ? v.confirm : v.found), CFG.bizDays, null)"],
    // record form
    ["incident type ticked although compromise not established", "box(pdSure && i===ki)", "box(i===ki)"],
    ["hold note removed", 'if (!pdSure) o.push(D.kindHold.replace("{s}", v.pd === "no" ? D.pdNoName : D.pdPendName).replace("{t}", v.type));\n  else', "if (false) {}\n  else"],
    ["general count ticked although not established", "box(pdSure && Number(v.nGeneral) > 0)", "box(Number(v.nGeneral) > 0)"],
    ["special count ticked although not established", "box(pdSure && Number(v.nSpecial) > 0)", "box(Number(v.nSpecial) > 0)"],
    ["entered general count carried while pending", "(pdSure ? (v.nGeneral || D.r_unknown) : D.r_unknown)", "(v.nGeneral || D.r_unknown)"],
    ["entered special count carried while pending", "(pdSure ? (v.nSpecial || D.r_unknown) : D.r_unknown)", "(v.nSpecial || D.r_unknown)"],
    ["record count line kept when pd=no", 'if (v.pd === "no") o.push(D.r_total + D.r_totalNo);\n  else ', ""],
    ["memo counts carried while pending", '(v.pd === "yes" && v.nGeneral) || D.r_unknown', "v.nGeneral || D.r_unknown"],
    ["memo counts kept when pd=no", 'v.pd === "no" ? D.m2bNo : D.m2b', "D.m2b"],
    ["reconcile note missing in record", 'if (v.pd === "pending") o.push(D.r_72clar);', ""],
    ["leak time line printed when pd=no", 'if (v.pd !== "no" && v.leak && !isNaN(v.leak.getTime())) o.push(D.r_leakL', "if (v.leak && !isNaN(v.leak.getTime())) o.push(D.r_leakL"],
    ["72 hour question pre-ticked Yes", "box(false) + D.r_yes", "box(true) + D.r_yes"],
    ["incident type list order changed", 'var zhIdx = ["竊取","洩漏","竄改","毀損","滅失"]', 'var zhIdx = ["洩漏","竊取","竄改","毀損","滅失"]'],
    ["occurrence time line shows discovery time", "o.push(D.r_when + fmt(v.occur));", "o.push(D.r_when + fmt(v.found));"],
    ["notice timing wording ignores pending", 'v.pd === "pending" ? D.r_notifyTimePend : D.r_notifyTime', "D.r_notifyTime"],
    // memo
    ["memo says B applies even if compromise pending", '(v.pd === "pending" ? D.eB_onClar : D.eB_on)', "D.eB_on"],
    ["memo status line drops reconcile note", '(v.pd === "pending" ? D.m3bClar : D.m3bYes)', "D.m3bYes"],
    ["memo premise for pending impact dropped", "(L.aState === \"pending\" ? D.m3phoneNoPend : D.m3phoneNo)", "D.m3phoneNo"],
    ["memo stand-in wording swapped", "(L.b.leakKnown ? D.m4cpendLeak : D.m4cpendStand)", "(L.b.leakKnown ? D.m4cpendStand : D.m4cpendLeak)"],
    ["memo police line dropped", '(L.aState === "on" ? D.ePolice', '(false ? D.ePolice'],
    // screen
    ["B screen text ignores reconcile state", '(v.pd === "pending" ? L.btextClar : L.btext)', "L.btext"],
    ["C pending card shows the confirmed wording", "cutoff: L.cpendCut,", "cutoff: L.instantCond,"],
    ["insurer prompt-only note when impact pending", '(SECTOR !== "bank" && v.impact === "pending") ? L.a1noCond : L.a1no', "L.a1no"],
    ["insurer prompt-only value when impact pending", '(SECTOR !== "bank" && v.impact === "pending") ? L.a1fastCond : L.a1fast', "L.a1fast"],
    ["bank item 7 off rule changed", 'var aOff = isBank ? v.harm === "no" : v.impact === "no";', 'var aOff = isBank ? v.harm === "yes" : v.impact === "no";'],
    // form hint
    ["form hint always the old wording", 'return imp === "yes" ? L.harm_def_y : imp === "no" ? L.harm_def_n : L.harm_def;', 'return L.harm_def_y;'],
    ["form hint ignores bank", 'if (SECTOR === "bank") return L.harm_def;', ""],
    ["form hint not refreshed on impact change", 'document.getElementById("f_impact").addEventListener("change", function(){ document.getElementById("t_harm_def").textContent = harmDefText(T()); });', ""],
    // v2.10: independence of lines A, B and C
    ["a blocked line blocks every line again", "if (common > 0){", "if (miss.length){"],
    ["partial-block alert not shown", "if (miss.length){\n    alertBox.hidden = false;\n    alertBox.innerHTML = T().missHeadPart", "if (false){\n    alertBox.hidden = false;\n    alertBox.innerHTML = T().missHeadPart"],
    ["record still produced when B/C is blocked", 'OUT.record = bM.length ? "" : draftRecord(v, L);', "OUT.record = draftRecord(v, L);"],
    ["script still produced when A is blocked", 'OUT.script = aM.length ? "" : draftScript(v, L);', "OUT.script = draftScript(v, L);"],
    ["missing confirmation classed as a B/C defect", "if (!v.confirm || isNaN(v.confirm.getTime())) pa(", "if (!v.confirm || isNaN(v.confirm.getTime())) pb("],
    ["missing compromise status classed as an A defect", "if (!v.pd) pc(", "if (!v.pd) pa("],
    ["pd=no with major classed as an A defect", 'if (v.pd === "no" && v.major) pb(', 'if (v.pd === "no" && v.major) pa('],
    ["early leak classed as an A defect", "v.leak < v.occur)\n    pb(", "v.leak < v.occur)\n    pa("],
    ["blocked A line shows no placeholder in the memo", "(L.aBlk ? D.m4aBlk : ", "("],
    ["blocked B line shows no placeholder in the memo", "(L.bBlk ? D.m4cBlk : ", "("],
    ["blocked A card shows a date", 'out.a1 = { name: L.a1, text: L.blk, cutoff: "—"', 'out.a1 = { name: L.a1, text: L.blk, cutoff: "2026-01-01"'],
    ["blocked B/C cards not marked off", 'out.b = { name: L.b, text: L.blk, cutoff: "—", note: "", off: true, blocked: true };', 'out.b = { name: L.b, text: L.blk, cutoff: "—", note: "", off: false, blocked: true };'],
    ["memo confirm time shows a date when A is blocked", 'L.aBlk ? orPh("", D.ph) : fmt(v.confirm)', "fmt(v.confirm)"],
    // v2.11: line C independence and pd-gated count validation
    ["early leak classed as a B and C defect", 'pb(strip(L.leak).replace(/（.*）|\\(.*\\)/,"") + (LANG', 'pc(strip(L.leak).replace(/（.*）|\\(.*\\)/,"") + (LANG'],
    ["missing compromise status blocks only B", "if (!v.pd) pc(", "if (!v.pd) pb("],
    ["general count validated although compromise not established", 'if (v.pd === "yes" && v.nGeneral && !', 'if (v.nGeneral && !'],
    ["special count validated although compromise not established", 'if (v.pd === "yes" && v.nSpecial && !', 'if (v.nSpecial && !'],
    ["C line never blocked", "var L = computeLines(v, aM.length > 0, bM.length > 0, cM.length > 0);", "var L = computeLines(v, aM.length > 0, bM.length > 0, false);"],
    ["blocked C card never rendered", "if (blkC) out.c = {", "if (false) out.c = {"],
    ["blocked C line shows no placeholder in the memo status", "L.cBlk ? D.m3cBlk", "false ? D.m3cBlk"],
    ["blocked C line shows confirmed premise in the memo", "(L.cBlk ? D.eC_blk :", "(false ? D.eC_blk :"],
    ["blocked C line shows a date in the memo C section", "L.cBlk ? D.m4dBlk", "false ? D.m4dBlk"],
    // v2.10: provisional start for line B
    ["line B stand-in start not marked provisional", ' + (leakKnown ? "" : L.bStandMark);', ";"],
    // v2.10: counts in the phone script
    ["script prints entered counts although compromise is not established", '(v.pd === "yes" && v.nGeneral) || D.r_unknown; }).replace("{b}", function(){ return (v.pd === "yes" && v.nSpecial) || D.r_unknown;', 'v.nGeneral || D.r_unknown; }).replace("{b}", function(){ return v.nSpecial || D.r_unknown;'],
    ["script count line removed", 'o.push("   " + (v.pd === "no" ? D.pdLineNo', 'void ("   " + (v.pd === "no" ? D.pdLineNo'],
    ["script count line ignores pd=no", 'v.pd === "no" ? D.pdLineNo :', 'false ? D.pdLineNo :'],
    // v2.10: buttons, handlers, styling
    ["Generate button not bound", 'document.getElementById("btnGen").addEventListener("click", generate);', ""],
    ["Reset button not bound", 'document.getElementById("btnReset").addEventListener("click", function(){', 'document.getElementById("btnReset").addEventListener("clickX", function(){'],
    ["copy and download buttons not bound", 'document.getElementById("output").addEventListener("click", function(e){', 'document.getElementById("output").addEventListener("clickX", function(e){'],
    ["language buttons not bound", 'b.addEventListener("click", function(){ applyLang(', 'b.addEventListener("clickX", function(){ applyLang('],
    ["sector select not bound", 'document.getElementById("f_sector").addEventListener("change", function(){', 'document.getElementById("f_sector").addEventListener("changeX", function(){'],
    ["editing a field no longer voids the output", "    markStale();\n  });", "  });"],
    ["copy button copies nothing", "if (b.getAttribute(\"data-act\") === \"copy\") copyText(text, DRAFT_VER);", "if (b.getAttribute(\"data-act\") === \"copy\") copyText(\"\", DRAFT_VER);"],
    ["download uses the wrong file name", "else download(text, T().names[key]);", "else download(text, T().names.script);"],
    ["urgent card style removed", ".line.urgent{border-left-color:var(--warn);background:#fdf6f4}", ""],
    ["urgent date colour removed", ".line.urgent .lc{color:var(--warn)}", ""],
    ["urgent class never applied", '(l.urgent ? " urgent" : "")', '""'],
    ["A1 card never urgent", '    a1.base = L.a1base.replace("{t}", function(){ return fmt(v.confirm); });\n    a1.urgent = true;\n  } else if (v.harm === "pending"){', '    a1.base = L.a1base.replace("{t}", function(){ return fmt(v.confirm); });\n  } else if (v.harm === "pending"){'],
    ["B card never urgent", "    b.urgent = true;", ""],
    ["reset leaves the major box ticked", 'document.getElementById("f_major").checked = false;\n  document.querySelectorAll("#f_harm input")', 'document.querySelectorAll("#f_harm input")'],
    ["blocked A line shows no status placeholder in the memo", "L.aBlk ? D.m3phoneBlk", "false ? D.m3phoneBlk"],
    ["blocked B line shows no status placeholder in the memo", "L.bBlk ? D.m3bBlk", "false ? D.m3bBlk"],
    ["blocked A premise missing in the memo", "L.aBlk ? D.eA_blk", "false ? D.eA_blk"],
    ["blocked B premise missing in the memo", "L.bBlk ? D.eB_blk", "false ? D.eB_blk"],
    // v2.12: the memo C conclusion must follow the compromise status in both places it appears
    ["memo status line C conclusion inverted", "L.cBlk ? D.m3cBlk : v.pd === \"no\" ? D.m3cNo :", "L.cBlk ? D.m3cBlk : v.pd === \"no\" ? D.m3cYes :"],
    ["memo section 4 C conclusion inverted", "L.cBlk ? D.m4dBlk : v.pd === \"no\" ? D.m4dNo :", "L.cBlk ? D.m4dBlk : v.pd === \"no\" ? D.m4d :"],
    ["memo status-line C written as established when there is no compromise", 'v.pd === "no" ? D.m3cNo :', 'v.pd === "no" ? D.m3cYes :'],
    // v2.13: Pie's round-12 escapes (first two classes) and same-family variants, planted and verified killed before publishing
    ["memo status-line C written as no-compromise although established", '.replace("{c}", L.cBlk ? D.m3cBlk : v.pd === "no" ? D.m3cNo : v.pd === "pending" ? D.m3cPend : D.m3cYes)', '.replace("{c}", L.cBlk ? D.m3cBlk : v.pd === "no" ? D.m3cNo : v.pd === "pending" ? D.m3cPend : D.m3cNo)'],
    ["memo item 2 notice-duty text itself inverted", '已查明個資受侵害；如符合個資法第 12 條要件，須即時通知當事人', '已查明個資受侵害；如符合個資法第 12 條要件，不必通知當事人'],
    ["memo item 4 notice-duty text itself inverted", '如符合個資法第 12 條要件，須即時辦理並保存通知紀錄', '如符合個資法第 12 條要件，不必辦理通知'],
    ["memo premise-line C written as no-compromise although established", 'C 線已查明個資受侵害，如符合個資法第 12 條要件須通知當事人；', 'C 線已查明沒有個資侵害，不適用；'],
    ["memo section-4 C written as not applicable although established", 'L.cBlk ? D.m4dBlk : v.pd === "no" ? D.m4dNo : v.pd === "pending" ? D.m4dPend : D.m4d', 'L.cBlk ? D.m4dBlk : v.pd === "no" ? D.m4dNo : v.pd === "pending" ? D.m4dPend : D.m4dNo'],
    ["memo status-line C written as established although still pending", 'v.pd === "pending" ? D.m3cPend : D.m3cYes', 'v.pd === "pending" ? D.m3cYes : D.m3cYes'],
    // v2.14: Pie's round-13 escapes (appended opposite conclusion; duplicate line name) and same-family variants
    ["memo section-4 C line gets an opposite conclusion appended", ': D.m4d));', ': D.m4d) + "本案不必通知當事人");'],
    ["memo section-4 C line gets an opposite conclusion appended only when line B is blocked", ': D.m4d));', ': D.m4d) + (L.bBlk ? "本案不必通知當事人" : ""));'],
    ["memo status-line C segment gets an opposite conclusion appended", 'v.pd === "pending" ? D.m3cPend : D.m3cYes; }));', 'v.pd === "pending" ? D.m3cPend : D.m3cYes; }) + "，本案不必通知當事人");'],
    ["memo premise-line C segment gets an opposite conclusion appended", ': D.eC_yes)) +', ': D.eC_yes)) + "本案不必通知當事人；" +'],
    ["memo status line repeats the B line name when B is blocked (zh)", 'm3bBlk: "未計算"', 'm3bBlk: "B 線未計算"'],
    ["memo status line repeats the C line name when C is blocked (en)", 'm3cBlk: "not calculated"', 'm3cBlk: "line C not calculated"'],
    ["memo status line repeats the A line name when A is blocked (zh)", 'm3phoneBlk: "未計算"', 'm3phoneBlk: "電話通報未計算"'],
    // v2.15: Pie's round-14 escapes (a contradicting sentence beside the correct C sentence, three places; a full-width space inside a repeated line name) and same-family variants
    ["memo gets a contradicting sentence on its own line below the section-4 C line (zh)", '  o.push("   " + D.m4e);', '  o.push("   本案不必通知當事人。");\n  o.push("   " + D.m4e);'],
    ["memo gets a contradicting sentence on its own line below the section-4 C line (en)", '  o.push("   " + D.m4e);', '  o.push("   No data subject notice is required.");\n  o.push("   " + D.m4e);'],
    ["memo status line gets a contradicting sentence before the correct C sentence (zh)", '；C 線{c}。', '；C 線本案不必通知當事人。{c}。'],
    ["memo status line gets a contradicting sentence before the correct C sentence (en)", '; line C {c}.', '; line C No data subject notice is required. {c}.'],
    ["memo premise line gets a contradicting sentence before the correct C sentence", '(L.cBlk ? D.eC_blk :', '"本案不必通知當事人；" + (L.cBlk ? D.eC_blk :'],
    ["memo premise line gets a contradicting sentence before the correct C sentence (en)", '(L.cBlk ? D.eC_blk :', '"No data subject notice is required; " + (L.cBlk ? D.eC_blk :'],
    ["memo status line repeats the B line name behind a full-width space when B is blocked (zh)", 'm3bBlk: "未計算"', 'm3bBlk: "　B 線未計算"'],
    ["memo status line repeats the B line name behind a line break when B is blocked (zh)", 'm3bBlk: "未計算"', 'm3bBlk: "\\nB 線未計算"'],
    ["memo status line repeats the C line name behind a separator when C is blocked (en)", 'm3cBlk: "not calculated"', 'm3cBlk: "line C; line C not calculated"'],
    // v2.16: Pie's round-15 escapes (contradicting sentences with no keyword; separator list bypass; stale record and memo after editing with line A blocked)
    ["memo gets a keyword-free contradicting sentence on its own line below the section-4 C line (zh)", '  o.push("   " + D.m4e);', '  o.push("   本案免予個別告知。");\n  o.push("   " + D.m4e);'],
    ["memo gets a keyword-free contradicting sentence on its own line below the section-4 C line (en)", '  o.push("   " + D.m4e);', '  o.push("   Individual notification may be omitted.");\n  o.push("   " + D.m4e);'],
    ["memo status line gets a keyword-free contradicting sentence before the correct C sentence (zh)", '；C 線{c}。', '；C 線本案免予個別告知。{c}。'],
    ["memo premise line gets a keyword-free contradicting sentence before the correct C sentence (en)", '(L.cBlk ? D.eC_blk :', '"Individual notification may be omitted; " + (L.cBlk ? D.eC_blk :'],
    ["memo section-4 C sentence carries a zero-width space (zh)", '（四）C 線通知當事人：如符合', '（四）C 線通知當事人：\u200b如符合'],
    ["memo section-4 C sentence carries an HTML entity (en)", '(d) Line C data subject notice: if the Article 12', '(d) Line C data&nbsp;subject notice: if the Article 12'],
    ["memo status line repeats the B line name behind a slash (zh)", 'm3bBlk: "未計算"', 'm3bBlk: " ／ B 線未計算"'],
    ["memo status line repeats the B line name behind a slash (en)", 'm3bBlk: "not calculated"', 'm3bBlk: " / line B not calculated"'],
    ["memo status line repeats the A line name behind a full-width slash (zh)", 'm3phoneBlk: "未計算"', 'm3phoneBlk: "／A 線電話通報未計算"'],
    ["editing a field never voids the earlier output", 'if (!OUT.script && !OUT.record && !OUT.memo) return;', 'if (true) return;'],
    // v2.17: replacement patterns in user text, and stale asynchronous clipboard callbacks
    ["system name used as a raw String.replace replacement in the memo subject ($& is expanded)", 'D.memoSubject.replace("{s}", function(){ return v.sys; })', 'D.memoSubject.replace("{s}", v.sys)'],
    ["system name used as a raw String.replace replacement in the event line of the phone script", 'D.eventLine.replace("{o}", function(){ return v.org; }).replace("{f}", function(){ return fmt(v.found); }).replace("{s}", function(){ return v.sys; })', 'D.eventLine.replace("{o}", function(){ return v.org; }).replace("{f}", function(){ return fmt(v.found); }).replace("{s}", v.sys)'],
    ["system name used as a raw String.replace replacement in the system line of the phone script", 'D.sysLine.replace("{s}", function(){ return v.sys; })', 'D.sysLine.replace("{s}", v.sys)'],
    ["system name used as a raw String.replace replacement in the system line of the record", 'D.r_sysline.replace("{s}", function(){ return v.sys; })', 'D.r_sysline.replace("{s}", v.sys)'],
    ["organisation used as a raw String.replace replacement in the event line of the phone script", '.replace("{o}", function(){ return v.org; }).replace("{f}", function(){ return fmt(v.found); }).replace("{s}"', '.replace("{o}", v.org).replace("{f}", function(){ return fmt(v.found); }).replace("{s}"'],
    ["user text braces are not encoded before the templates are filled", 'return decB(draftMemo_(encV(v), L));', 'return decB(draftMemo_(v, L));'],
    ["encoded braces are not decoded in the script", 'return decB(draftScript_(encV(v), L));', 'return draftScript_(encV(v), L);'],
    ["clipboard failure path and fallback copy both ignore the draft version", 'if (ver === DRAFT_VER) fallbackCopy(text, ver); });\n  } else fallbackCopy(text, ver);\n}\nfunction fallbackCopy(text, ver){\n  if (ver === undefined) ver = DRAFT_VER;\n  if (ver !== DRAFT_VER) return;', 'fallbackCopy(text, ver); });\n  } else fallbackCopy(text, ver);\n}\nfunction fallbackCopy(text, ver){\n  if (ver === undefined) ver = DRAFT_VER;'],
    ["copy success confirmation ignores the draft version", 'if (ver === DRAFT_VER) toast(T().copied);', 'toast(T().copied);'],
    ["clipboard failure path hands the current version to the fallback copy", 'if (ver === DRAFT_VER) fallbackCopy(text, ver);', 'fallbackCopy(text, DRAFT_VER);'],
    ["clearing the drafts does not change the draft version", 'function clearOut(){ DRAFT_VER++;', 'function clearOut(){'],
    ["generating does not change the draft version", '  DRAFT_VER++;\n  OUT.script =', '  OUT.script ='],
    ["copy success confirmation compares with itself instead of the draft version", 'if (ver === DRAFT_VER) toast(T().copied); })', 'if (ver === ver) toast(T().copied); })'],
    // v2.18: every printed deadline carries the input it was counted from
    ["script drops the line A written report basis line", '    if (L.a2.base) o.push("   " + L.a2.base);\n    if (L.a2.manualNote) o.push("   " + L.a2.manualNote);\n    o.push("   " + D.basisL', '    if (L.a2.manualNote) o.push("   " + L.a2.manualNote);\n    o.push("   " + D.basisL'],
    ["script drops the line A call basis line", '  if (L.a1.base) o.push(L.a1.base);', ''],
    ["memo drops the line A call basis line", '  if (L.a1.base) o.push("   " + L.a1.base);', ''],
    ["memo drops the line A written report basis line", '  if (L.a2.base) o.push("   " + L.a2.base);\n  if (L.a2.manualNote) o.push("   " + L.a2.manualNote);\n  o.push("   " + (L.bBlk ? D.m4cBlk', '  if (L.a2.manualNote) o.push("   " + L.a2.manualNote);\n  o.push("   " + (L.bBlk ? D.m4cBlk'],
    ["memo drops the line B basis line", '  if (L.b.base) o.push("   " + L.b.base);\n  o.push("   " + (L.cBlk ? D.m4dBlk', '  o.push("   " + (L.cBlk ? D.m4dBlk'],
    ["record drops the line B basis line after the due time", '    if (L.b.base) o.push("   " + L.b.base);\n  } else if (v.pd === "no"){', '  } else if (v.pd === "no"){'],
    ["record drops the line B basis line after the estimate", '    if (L.b.base) o.push("   " + L.b.base);\n  }\n  o.push("");\n  o.push(D.r_note1);', '  }\n  o.push("");\n  o.push(D.r_note1);'],
    ["bank call time keeps the placeholder although the actual notice time was entered", 'v.sector === "bank" && v.report && !isNaN(v.report.getTime()) ? fmt(v.report) + D.callReported : D.fillNow', 'false ? "" : D.fillNow'],
    ["call time shows an entered notice time for the insurer too", 'v.sector === "bank" && v.report && !isNaN(v.report.getTime()) ? fmt(v.report) + D.callReported : D.fillNow', 'v.report && !isNaN(v.report.getTime()) ? fmt(v.report) + D.callReported : D.fillNow'],
    ["line A written report basis names the discovery time instead of the occurrence time", 'return fmt(occurKnown ? baseT : (isBank ? v.confirm : v.found)); }) };', 'return fmt(v.found); }) };'],
    ["line A written report basis names the confirmation time instead of the actual notice time (bank)", 'return fmt(occurKnown ? baseT : (isBank ? v.confirm : v.found)); }) };', 'return fmt(isBank ? v.confirm : (occurKnown ? baseT : v.found)); }) };'],
    ["line A written report basis always uses the not-entered wording", '(occurKnown ? L.a2baseKnown : L.a2baseUnk)', 'L.a2baseUnk'],
    ["line B basis names the discovery time although the leak time was entered", '(leakKnown ? L.bbaseLeak : L.bbaseFound).replace("{t}", function(){ return fmt(bBase); });\n  } else if', '(leakKnown ? L.bbaseLeak : L.bbaseFound).replace("{t}", function(){ return fmt(v.found); });\n  } else if'],
    ["line A call basis names the discovery time instead of the confirmation time", 'a1.base = L.a1base.replace("{t}", function(){ return fmt(v.confirm); });\n    a1.urgent = true;\n  } else if', 'a1.base = L.a1base.replace("{t}", function(){ return fmt(v.found); });\n    a1.urgent = true;\n  } else if'],
    ["deadline cards do not show the basis line", "    (l.base ? '<p class=\"lbase\">' + esc(l.base) + '</p>' : '') +", ''],
    ["editing a field voids only the script and record, not the memo, when the phone script is empty", 'if (!OUT.script && !OUT.record && !OUT.memo) return;', 'if (!OUT.script && !OUT.record) return;'],
    ["editing a field does nothing when the phone script is empty", 'if (!OUT.script && !OUT.record && !OUT.memo) return;', 'if (!OUT.script) return;'],
  ];
  const fs = require("fs");
  const src = fs.readFileSync(file, "utf8");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mut-"));
  const fromV = process.env.MUT_FROM === undefined ? 1 : Number(process.env.MUT_FROM), toV = process.env.MUT_TO === undefined ? MUT.length : Number(process.env.MUT_TO);
  if (!Number.isInteger(fromV) || !Number.isInteger(toV) || fromV < 1 || toV > MUT.length || fromV > toV) {
    console.log(`INVALID RANGE: MUT_FROM=${process.env.MUT_FROM} MUT_TO=${process.env.MUT_TO}; valid ranges are whole numbers 1 <= FROM <= TO <= ${MUT.length}. No mutant was run.`);
    process.exit(2);
  }
  const lo = fromV - 1, hi = toV;
  const planted = {};
  // v2.17: the page passes every template replacement as a function; older mutants are written with plain arguments, so their find/to text is normalised the same way (mutants that deliberately plant a raw replacement are exempt for the planted side)
  const wrapRepl = (t) => {
    let out = "", p = 0; const re = /\.replace\("\{[a-zA-Z0-9]+\}", /g; let m;
    while ((m = re.exec(t))) {
      let j = re.lastIndex, d = 0, q = null;
      for (; j < t.length; j++) { const c = t[j]; if (q) { if (c === "\\") { j++; continue; } if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if ("([{".includes(c)) d++; else if (")]}".includes(c)) { if (d === 0) break; d--; } }
      if (j >= t.length) break;
      const expr = t.slice(re.lastIndex, j);
      out += t.slice(p, re.lastIndex);
      out += /^function\(\)\{ return /.test(expr) ? expr : "function(){ return " + expr + "; }";
      p = j; re.lastIndex = j;
    }
    return out + t.slice(p);
  };
  MUT.forEach(([name, find0, to0], i) => {
    if (i < lo || i >= hi) return;
    const find = wrapRepl(find0), to = /raw String\.replace/.test(name) ? to0 : wrapRepl(to0);
    if (src.split(find).length - 1 < 1) return;
    fs.writeFileSync(path.join(dir, "m" + i + ".html"), src.split(find).join(to));
    planted[i] = true;
  });
  // every mutant runs the ENTIRE suite to completion: the full 17,280-combination oracle matrix and every other check, no sampling, no stop at the first failed assertion.
  // A mutant prints one verdict line at the end: "KILLED: n assertion(s) failed; first: ..." or "SURVIVED: all n checks passed". A crash (no verdict line) is NOT a kill.
  const TIMEOUT = Number(process.env.MUT_TIMEOUT || 300), PAR = Number(process.env.MUT_PAR || 1), CHUNK = Number(process.env.MUT_CHUNK || 4);
  const rd = (f) => { try { return fs.readFileSync(path.join(dir, f), "utf8"); } catch (e) { return ""; } };
  if (!process.env.MUT_NOBASE) cp.spawnSync("sh", ["-c", `MUTANT=1 ${process.execPath} ${__filename} ${file} > ${dir}/base.out 2> ${dir}/base.err; echo $? > ${dir}/base.code`], { stdio: "inherit" });
  console.log("baseline (unmutated page): " + (process.env.MUT_NOBASE ? "not re-run in this batch (run separately)" : rd("base.code").trim() === "0" ? "passes" : "FAILS, mutation test void"));
  console.log(`batching: PAR=${PAR} CHUNK=${CHUNK} TIMEOUT=${TIMEOUT}s; run a subset with MUT_FROM=<first> MUT_TO=<last> (1-based, inclusive); results print after every chunk of ${CHUNK}`);
  let killed = 0, ran = 0, errors = 0, notPlanted = 0, survived = 0, notStarted = 0; const surv = [];
  MUT.forEach(([name], i) => {
    if (i < lo || i >= hi || planted[i]) return;
    notPlanted++; console.log(`NOT PLANTED ${String(i + 1).padStart(3)} ${name}`); surv.push(name);
  });
  const classify = (i) => {
    const name = MUT[i][0];
    if (rd("m" + i + ".start") === "") { notStarted++; surv.push(name); console.log(`NOT STARTED ${String(i + 1).padStart(3)} ${name}  <- the batch launcher failed before this mutant began; not counted as run`); return; }
    ran++;
    const code = rd("m" + i + ".code").trim();
    const hit = rd("m" + i + ".out").split("\n").find((l) => /^KILLED(:| by) /.test(l));
    if (code !== "0" && hit) {
      killed++;
      console.log(`killed   ${String(i + 1).padStart(3)} ${name}  <- ${hit.slice(0, 110)}`);
    } else if (code !== "0") {
      // the suite ended without any assertion catching the defect (crash or timeout): NOT a kill
      errors++; surv.push(name);
      const why = (rd("m" + i + ".err").split("\n").find((l) => /Error/.test(l)) || "no verdict line (crash or timeout)").slice(0, 100);
      console.log(`ERROR    ${String(i + 1).padStart(3)} ${name}  <- ${why}; counted as NOT killed`);
    } else { survived++; surv.push(name); console.log(`SURVIVED ${String(i + 1).padStart(3)} ${name}`); }
  };
  const ids = Object.keys(planted).map(Number).sort((a, b) => a - b);
  for (let c0 = 0; c0 < ids.length; c0 += CHUNK) {
    const chunk = ids.slice(c0, c0 + CHUNK);
    const cmds = chunk.map((i) => `echo started > ${dir}/m${i}.start; MUTANT=1 timeout ${TIMEOUT} ${process.execPath} ${__filename} ${dir}/m${i}.html > ${dir}/m${i}.out 2> ${dir}/m${i}.err; echo $? > ${dir}/m${i}.code`);
    fs.writeFileSync(path.join(dir, "cmds.txt"), cmds.join("\n") + "\n");
    cp.spawnSync("sh", ["-c", `tr '\\n' '\\0' < ${dir}/cmds.txt | xargs -0 -P ${PAR} -I{} sh -c '{}'`], { stdio: "inherit" });
    const k0 = killed, e0 = errors, sv0 = survived, ns0 = notStarted;
    chunk.forEach(classify);
    console.log(`chunk ${chunk[0] + 1}-${chunk[chunk.length - 1] + 1}: ${killed - k0} killed, ${errors - e0} crashed/timed out, ${survived - sv0} survived, ${notStarted - ns0} not started`);
  }
  const selected = hi - lo, plantedN = Object.keys(planted).length;
  console.log(`mutants selected: ${selected} (range ${fromV}-${toV} of ${MUT.length} in total), planted: ${plantedN}, not planted: ${notPlanted}, not started (launcher failed): ${notStarted}, run: ${ran}, killed by an assertion: ${killed}, crashed or timed out without assertion: ${errors}, survived: ${survived}`);
  const bad = ran === 0 || notPlanted > 0 || notStarted > 0 ||  plantedN + notPlanted !== selected || ran + notStarted !== plantedN || killed !== ran || (!process.env.MUT_NOBASE && rd("base.code").trim() !== "0");
  if (bad) console.log(`FAIL: not every selected mutant was planted, run and killed${ran === 0 ? " (none was run)" : ""}`);
  process.exit(bad ? 1 : 0);
}

function check(name, cond, detail) {
  if (cond) pass++; else {
    fail++; if (!mutFirst) mutFirst = name;
    console.log("FAIL " + name + (detail ? "  :: " + detail : ""));
  }
}

function run(o) {
  const pool = (run.pool = run.pool || {});
  const { ctx, els, el } = o.reuse ? (pool[o.reuse] = pool[o.reuse] || makeCtx()) : makeCtx();
  if (o.reuse) { for (const e of Object.values(els)) if (e && typeof e === "object" && e.id) { e.value = ""; e.checked = false; e.hidden = false; e.innerHTML = ""; e.textContent = ""; e.placeholder = ""; e.style = {}; e.options = [{}, {}, {}, {}]; } els.__harm = undefined; }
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
  for (const [k, val2] of Object.entries(o.raw || {})) el(k).value = val2;
  const tagO = JSON.stringify(o).slice(0, 140);
  let v = {}, miss = Object.assign([], { a: [], b: [] }), L = null;
  try {
    v = vm.runInContext("collect()", ctx);
    miss = vm.runInContext("validate(collect())", ctx);
    if (!miss.length) L = vm.runInContext("computeLines(collect())", ctx);
    vm.runInContext("generate()", ctx);
  } catch (e) { check("page must not throw on input " + tagO, false, String(e && e.message)); }
  // a blocked page has no result: hand back an inert stand-in so that a test dereferencing it FAILS its assertion instead of crashing the suite
  const DEAD = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : DEAD), apply: () => DEAD });
  return { ctx, v, miss, L: L || (miss.length ? DEAD : null), OUT: vm.runInContext("OUT", ctx), els, el };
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
  if (r.miss.length) continue;
  check("ins case " + n + " A1", r.L.a1.cutoff === a1, r.L.a1.cutoff);
  check("ins case " + n + " A2", r.L.a2.cutoff.startsWith(a2), r.L.a2.cutoff);
  check("ins case " + n + " B (no leak time: carries the provisional mark)", r.L.b.cutoff === b + "（暫估：以事件發現時間代替個資外洩時間）", r.L.b.cutoff);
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
  check("DST-edge B (+72 h)", d.L.b.cutoff === "2026-03-11 01:50（週三）" + "（暫估：以事件發現時間代替個資外洩時間）", d.L.b.cutoff);
  const m = run({ found: "2026-12-04T23:50", confirm: "2026-12-04T23:50" });
  check("midnight crossing A1", m.L.a1.cutoff === "2026-12-05 00:20（週六）", m.L.a1.cutoff);
  const y = run({ occur: "2026-12-30T10:00", found: "2026-12-30T10:00", confirm: "2026-12-30T10:10" });
  check("year-end A2 uses the 2027 table", y.L.a2.cutoff.startsWith("2027-01-"), y.L.a2.cutoff);
  // Case 4: weekend start
  const c4 = run({ occur: "2026-12-04T17:00", found: "2026-12-04T17:00", confirm: "2026-12-04T17:20" });
  check("case 4 A1", c4.L.a1.cutoff === "2026-12-04 17:50（週五）", c4.L.a1.cutoff);
  check("case 4 A2", c4.L.a2.cutoff.startsWith("2026-12-15（週二"), c4.L.a2.cutoff);
  check("case 4 B", c4.L.b.cutoff === "2026-12-07 17:00（週一）" + "（暫估：以事件發現時間代替個資外洩時間）", c4.L.b.cutoff);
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
  check("v2.18 footer version", /v2\.18/.test(html) && !/v2\.17/.test(html));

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
  // ===== v2.9 oracle matrix: independent expected values vs RENDERED text =====
  {
    const pad = (n) => String(n).padStart(2, "0");
    const WD = { zh: ["日", "一", "二", "三", "四", "五", "六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
    const dtS = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const dtW = (d, lang) => dtS(d) + (lang === "zh" ? `（週${WD.zh[d.getDay()]}）` : ` (${WD.en[d.getDay()]})`);
    const dayS = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const un = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    const cnt = (s, sub) => s.split(sub).length - 1;
    // Independent business-day oracle. December 2026 has no public holiday before 12/25, so weekends are the only skipped days here.
    const addBiz = (base, n) => { const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1); let k = 0; for (;;) { const w = d.getDay(); if (w !== 0 && w !== 6) { k++; if (k === n) return d; } d.setDate(d.getDate() + 1); } };
    const LIT = {
      zh: { na: "不適用", fast: "儘速（無明訂分鐘數）", fastCond: "若認定為重大偶發事件：儘速（無明訂分鐘數）",
        aMark: "（適用性待評估，保守試算，非已觸發）", bMark: "（重大性尚未認定，保守試算，非已觸發；起點須經法遵確認）",
        bStandMark: "（暫估：以事件發現時間代替個資外洩時間）", clarMark: "（預警試算：個資侵害待查明，須先釐清與已勾選之重大個資事故是否一致）", clar: "先釐清", clarMemo: "先釐清",
        cYes: "符合第 12 條要件時，查明後即時", cPend: "待查明（查明後即時，現無截止時刻）",
        a2suf: (d) => `（週${WD.zh[d.getDay()]}，當日截止，條文未訂時刻）`, manual: /需人工覆核/, trig: "非已觸發",
        uncond: "法規要求「儘速」電話通報", cond: "若認定為重大偶發事件", premise: "以屬重大偶發事件為前提", done30: "已／未於 30 分鐘內完成",
        leakPh: "發現個資外洩時間", foundPh: "事件發現時間", notEntered: "未填", stand: "代入",
        statusRe: /^（二）通報情形：/, m4a: /A 線電話通報（/, m4b: /A 線函報詳細資料：/, m4c: /B 線重大個資事故通報（金管會）：/, m2b: /^（二）受影響個資：/,
        eBon: "B 線重大個資事故通報成立", eBclar: "B 線已勾選重大個資事故，但個資侵害待查明，須先釐清",
        kindLine: "事件發生種類：", totalLine: "個資侵害之總筆數（大約）：", hold: "個資侵害狀態為「", notifyNo: "不適用（已查明沒有個資受侵害）", actual: "實際通知時間", leakLine: "發現個資外洩時間：",
        web: /官網公告/, kindLeak: "洩漏", deadline: "通報時限：", unknown: "不明", gen: "一般個資", spe: "特種個資", unit: " 筆", sep: "　", other: "其他侵害事故",
        rec72: "是否於發現個資外洩後 72 小時通報本會：□是　□否，理由：____", rec72re: /^是否於發現個資外洩後 72 小時/, clarRec: "〔須先釐清：", pdNoLine: "已選「已查明沒有個資受侵害」",
        whenSet: (d) => "事件發生時間：" + dtW(d, "zh"), whenNo: "事件發生時間：不明，需人工覆核", foundRef: (d) => "發現時間（供參考，非發生時間）：" + dtW(d, "zh"),
        hdYes: "仍須儘速電話通報", hdNo: "A 線不成立", hdPend: "若認定為重大偶發事件", hdOld: "選「否」僅須儘速電話通報", hdBankNo: "第 7 款不成立",
        m2bYes: (a, b) => `（二）受影響個資：一般個資 ${a} 筆、特種個資 ${b} 筆；類型 〔請填入〕。`, m2bNo: "（二）受影響個資：不適用（已查明沒有個資受侵害）。",
        // v2.13: C-line conclusion and blocked-marker oracle strings are FIXED CONSTANTS typed into this harness, never read from the page under test
        basis: {"key": "起算依據", "a1": "A 線電話通報期限起算依據：確認時間 {t}。", "a2k_ins": "A 線函報期限起算依據：事件發生時間 {t}（自發生次日起算）。", "a2k_bank": "A 線函報期限起算依據：實際向主管機關通報時間 {t}（自通報次日起算）。", "a2u_ins": "A 線函報期限起算依據：事件發生時間未填，暫以發現時間 {t} 代入（屬暫估）。", "a2u_bank": "A 線函報期限起算依據：實際通報時間未填，暫以確認時間 {t} 代入（屬暫估）。", "bl": "B 線 72 小時期限起算依據：發現個資外洩時間 {t}（條文未明訂起算點，須經法遵確認）。", "bf": "B 線 72 小時期限起算依據：發現個資外洩時間未填，暫以事件發現時間 {t} 代入（屬暫估）。", "call": "撥出時間：", "callrep": "（您填入的實際通報時間，請與實際撥出時間核對）", "callfill": "〔撥出時填寫〕"}, memoC: { keys: {"簽　呈（草稿）": [1, 1], "============": [1, 1], "主旨：關於「sys」洩漏": [0, 1], "說明：": [1, 1], "一、事件經過": [1, 1], "X於 2026-12-0": [1, 1], "s": [1, 1], "目前應變狀態：應變中，尚": [1, 1], "二、影響評估": [1, 1], "（一）受影響人數：約 1": [1, 1], "（二）受影響個資：一般個": [0, 1], "（三）客戶權益受損：是": [0, 1], "（四）營運影響：〔請填列": [1, 1], "（五）法遵影響：A 線重": [0, 1], "（六）財務與商譽影響：〔": [1, 1], "三、應變措施": [1, 1], "（一）已採取：〔請填列〕": [1, 1], "（二）通報情形：A 線電": [1, 1], "（三）紀錄保存：通報與通": [1, 1], "（四）立即通知治安或其他": [1, 1], "四、後續時程": [1, 1], "（一）A 線電話通報（保": [0, 1], "A 線電話通報期限起算依": [0, 1], "（二）A 線函報詳細資料": [0, 1], "A 線函報期限起算依據：": [0, 1], "事件發生時間未填：7 個": [0, 1], "（三）B 線重大個資事故": [1, 1], "B 線 72 小時期限起": [0, 1], "（四）C 線通知當事人：": [1, 1], "（五）根因分析與矯正預防": [1, 1], "（六）通報所屬公會：依保": [0, 1], "（七）檢討報告提報：〔請": [1, 1], "擬辦：陳請　核示。": [1, 1], "※ 本產出為參考範本，須": [1, 1], "※ 法規依據：來源一、二": [0, 1], "（五）法遵影響：A 線未": [0, 1], "（一）A 線電話通報期限": [0, 1], "（二）A 線函報期限：未": [0, 1], "（二）受影響個資：不適用": [0, 1], "（五）法遵影響：A 線不": [0, 1], "（五）法遵影響：A 線適": [0, 1], "（三）客戶權益受損：否": [0, 1], "（三）客戶權益受損：評估": [0, 1], "（三）第 7 款（資通安": [0, 1], "（一）A 線電話通報（銀": [0, 1], "實際通報時間未填：銀行業": [0, 1], "（六）若屬重大偶發事件且": [0, 1], "※ 法規依據：來源二、三": [0, 1], "（五）法遵影響：A 線第": [0, 1], "主旨：關於「sys」駭客": [0, 1]}, eHead: "（五）法遵影響：", eAset: ["A 線重大偶發事件通報成立；", "A 線適用性待評估（保守試算，非已觸發）；", "A 線不成立（須人工確認）；", "A 線第 7 款未成立，其他款另行人工判定；", "A 線未計算（欄位缺漏或矛盾）；"], eBset: ["B 線已勾選重大個資事故，但個資侵害待查明，須先釐清，暫列預警試算，不作已成立之結論；", "B 線不適用（已查明沒有個資侵害）；", "B 線重大個資事故通報成立；", "B 線尚未認定為重大個資事故（含待判定），認定後須補算；", "B 線未計算（欄位缺漏或矛盾）；"], lang: "zh", stPre: "（二）通報情形：", stA: "A 線電話通報", stB: "；B 線", stC: "；C 線",
          A_SET: ["已／未於 30 分鐘內完成", "第 7 款未成立，A 線 30 分鐘不計；其他款另行人工判定", "儘速辦理", "儘速辦理（以屬重大偶發事件為前提；適用性待評估）", "待評估；若成立，須於確認後 30 分鐘內完成，目前不列已／未完成", "不適用（A 線不成立）", "未計算"],
          B_SET: ["須於期限內通報金管會", "不適用（已查明沒有個資侵害）", "重大性尚未認定，未列為已通報，不代表免報", "已勾選重大個資事故，但個資侵害待查明，須先釐清；暫列預警，尚不能視為已成立", "未計算"],
          nameRe: { A: /A\s*線/g, B: /B\s*線/g, C: /C\s*線/g }, stName: "C 線", cTalk: /當事人|C\s*線|不必|無須|不需|無需/, stSep: "；", stEnd: "。", stMark: "未計算", dupRe: /([ABC]\s*線)[\s,，、;；:：.。]*\1/,
          pol: ["", "另有立即通知治安或其他有關機關之獨立義務。", "若屬重大偶發事件，另有立即通知治安或其他有關機關之獨立義務，緊急補救不待評估結果。"],
          stBlk: "C 線未計算", stNo: "已查明沒有個資侵害，不適用",
          stPend: "個資侵害待查明；若符合個資法第 12 條要件，查明後即時通知當事人（通知狀態：〔請填列〕）",
          stYes: "已查明個資受侵害；如符合個資法第 12 條要件，須即時通知當事人（通知狀態：〔請填列〕）",
          s4Blk: "（四）C 線通知當事人：未計算（欄位缺漏或矛盾）。", s4No: "（四）C 線通知當事人：不適用（已查明沒有個資侵害）。",
          s4Pend: "（四）C 線通知當事人：待查明；若符合個資法第 12 條要件，查明後即時辦理，並保存通知紀錄。",
          s4Yes: "（四）C 線通知當事人：如符合個資法第 12 條要件，須即時辦理並保存通知紀錄；實際通知時間：〔請填列〕。",
          eBlk: "C 線未計算（欄位缺漏或矛盾）；", eNo: "C 線不適用（已查明沒有個資侵害）。",
          ePend: "C 線待查明；若符合第 12 條要件，查明後即時通知當事人；", eYes: "C 線已查明個資受侵害，如符合個資法第 12 條要件須通知當事人；" },
        blkM: { eA: "A 線未計算（欄位缺漏或矛盾）；", eB: "B 線未計算（欄位缺漏或矛盾）；", eC: "C 線未計算（欄位缺漏或矛盾）；",
          phone: "A 線電話通報未計算", b: "B 線未計算", c: "C 線未計算",
          m3d: "（四）立即通知治安或其他有關機關：A 線未計算（欄位缺漏或矛盾），待補齊後重新產出。",
          m4a: "（一）A 線電話通報期限：未計算（欄位缺漏或矛盾）。", m4b: "（二）A 線函報期限：未計算（欄位缺漏或矛盾）。",
          m4c: "（三）B 線重大個資事故通報期限：未計算（欄位缺漏或矛盾）。", m4d: "（四）C 線通知當事人：未計算（欄位缺漏或矛盾）。",
          ph: "請填入", card: "本線未計算（欄位缺漏或矛盾，見上方提示）；不影響其他線",
          docS: "電話稿未產出：A 線欄位缺漏或矛盾（見上方提示）；B、C 線不受影響。", docR: "通報紀錄表未產出：B 線欄位缺漏或矛盾（見上方提示）；A、C 線不受影響。" } },
      en: { na: "Not applicable", fast: "Prompt (no fixed minutes)", fastCond: "If decided to be a major incidental event: prompt (no fixed minutes)",
        aMark: " (applicability pending; conservative estimate, not triggered)", bMark: " (major status not yet assessed; conservative estimate, not triggered; starting point to be confirmed with compliance)",
        bStandMark: " (provisional: the incident discovery time stands in for the personal data leak time)", clarMark: " (early-warning estimate: compromise still to be established; reconcile with the ticked major personal data incident first)", clar: "reconciled first", clarMemo: "reconcile first",
        cYes: "Immediate once established, if the Article 12 conditions are met", cPend: "To be established (immediate once established; no deadline yet)",
        a2suf: (d) => ` (${WD.en[d.getDay()]}, end of day; the rule sets no time of day)`, manual: /manual review needed/, trig: "not triggered",
        uncond: "The rules require prompt telephone notification", cond: "decided to be a major incidental event", premise: "premise that it is a major incidental event", done30: "completed / not completed within 30 minutes",
        leakPh: "personal data leak discovery time", foundPh: "incident discovery time", notEntered: "not entered", stand: "stand-in",
        statusRe: /^\(b\) Notification status: /, m4a: /Line A telephone notification \(/, m4b: /Line A written report: /, m4c: /Line B major personal data incident notification \(FSC\): /, m2b: /^\(b\) Personal data affected: /,
        eBon: "line B major personal data incident notification applies", eBclar: "line B: major personal data incident is ticked but compromise is still to be established",
        kindLine: "Type of incident: ", totalLine: "Approximate number of personal data records infringed: ", hold: "Personal data compromise status is \"", notifyNo: "Not applicable (established that no personal data was compromised)", actual: "Actual notice time", leakLine: "Personal data leak discovered at: ",
        web: /website notice/i, kindLeak: "Leak", deadline: "Notification deadline: ", unknown: "Unknown", gen: "general records", spe: "sensitive records", unit: "", sep: "   ", other: "Other infringement",
        rec72: "Notified to the FSC within 72 hours of discovering the personal data leak (official form wording): □Yes   □No, reason: ____", rec72re: /^Notified to the FSC within 72 hours/, clarRec: "[Reconcile first: ", pdNoLine: "* \"No personal data compromised\" was selected",
        whenSet: (d) => "Time of incident: " + dtW(d, "en"), whenNo: "Time of incident: unknown, manual review needed", foundRef: (d) => "Discovery time (for reference, not the occurrence time): " + dtW(d, "en"),
        hdYes: "still requires prompt telephone", hdNo: "does not arise", hdPend: "only if it is decided to be a major incidental event", hdOld: "No requires prompt telephone notification with no fixed", hdBankNo: "item 7 is not met",
        m2bYes: (a, b) => `(b) Personal data affected: ${a} general records and ${b} sensitive records. Types: 〔to be completed〕.`, m2bNo: "(b) Personal data affected: not applicable (established that no personal data was compromised).",
        basis: {"key": "Basis for", "a1": "Basis for the line A call deadline: confirmation time {t}.", "a2k_ins": "Basis for the line A written report deadline: occurrence time {t} (counted from the day after occurrence).", "a2k_bank": "Basis for the line A written report deadline: actual time of notice to the authority {t} (counted from the day after the notice).", "a2u_ins": "Basis for the line A written report deadline: occurrence time not entered, discovery time {t} used as a stand-in (provisional).", "a2u_bank": "Basis for the line A written report deadline: actual notice time not entered, confirmation time {t} used as a stand-in (provisional).", "bl": "Basis for the line B 72 hour deadline: personal data leak discovery time {t} (the rule does not state the starting point; confirm with compliance).", "bf": "Basis for the line B 72 hour deadline: personal data leak discovery time not entered, incident discovery time {t} used as a stand-in (provisional).", "call": "Time of call: ", "callrep": " (the actual notice time you entered; check it against the real call time)", "callfill": ""}, memoC: { keys: {"INTERNAL MEM": [1, 1], "============": [1, 1], "Subject: Han": [1, 1], "Details:": [1, 1], "1. Course of": [1, 1], "X discovered": [1, 1], "s": [1, 1], "Current resp": [1, 1], "2. Impact as": [1, 1], "(a) Individu": [1, 1], "(b) Personal": [1, 1], "(c) Customer": [0, 1], "(d) Operatio": [1, 1], "(e) Complian": [1, 1], "(f) Financia": [1, 1], "3. Response ": [1, 1], "(a) Measures": [1, 1], "(b) Notifica": [1, 1], "(c) Records:": [1, 1], "(d) Immediat": [1, 1], "4. Follow-up": [1, 1], "(a) Line A t": [1, 1], "Basis for th": [0, 3], "(b) Line A w": [1, 1], "Occurrence t": [0, 1], "(c) Line B m": [1, 1], "(d) Line C d": [1, 1], "(e) Root cau": [1, 1], "(f) Report t": [0, 1], "(g) Review r": [1, 1], "Recommendati": [1, 1], "* Reference ": [1, 1], "* Legal basi": [1, 1], "(c) Item 7 (": [0, 1], "Actual notic": [0, 1], "(f) If this ": [0, 1]}, eHead: "(e) Compliance impact: ", eAset: ["line A major incident notification applies; ", "line A applicability pending (conservative estimate, not triggered); ", "line A does not arise (manual confirmation needed); ", "line A item 7 not met, other items for a separate manual decision; ", "line A not calculated (a field is missing or inconsistent); "], eBset: ["line B: major personal data incident is ticked but compromise is still to be established, so reconcile first; shown as an early-warning estimate, not as established; ", "line B not applicable (established that no personal data was compromised); ", "line B major personal data incident notification applies; ", "line B not yet assessed as a major personal data incident (including undecided), to be computed once assessed; ", "line B not calculated (a field is missing or inconsistent); "], lang: "en", stPre: "(b) Notification status: ", stA: "Line A telephone notification ", stB: "; line B ", stC: "; line C ",
          A_SET: ["completed / not completed within 30 minutes", "item 7 not met, so the 30 minute call is not timed; other items for a separate manual decision", "handled promptly", "handled promptly (on the premise that it is a major incidental event; applicability pending)", "pending assessment; if it applies, due within 30 minutes of confirmation, so no completed or not completed status is stated yet", "not applicable (line A does not arise)", "not calculated"],
          B_SET: ["must be filed with the FSC within the deadline", "not applicable (established that no personal data was compromised)", "major status not yet assessed; not recorded as notified, which does not mean no report is due", "major personal data incident is ticked but compromise is still to be established; reconcile first; shown as an early warning, not yet to be treated as established", "not calculated"],
          nameRe: { A: /\bline\s*A\b/gi, B: /\bline\s*B\b/gi, C: /\bline\s*C\b/gi }, stName: "line C ", cTalk: /data subject|line\s*C|not required|no need|need not/i, stSep: "; ", stEnd: ".", stMark: "not calculated", dupRe: /\b(line\s*[ABC])[\s,;:.]*\1\b/i,
          pol: ["", " There is also a separate duty to notify the police or other relevant authorities immediately.", " If this is a major incidental event, there is also a separate duty to notify the police or other relevant authorities immediately; emergency remedial action does not wait for the assessment."],
          stBlk: "line C not calculated", stNo: "no compromise found, not applicable",
          stPend: "compromise still being established; if the Article 12 conditions are met, notify data subjects promptly once established (notice status: [complete])",
          stYes: "compromise established; if the Article 12 conditions are met, data subjects must be notified immediately (notice status: [complete])",
          s4Blk: "(d) Line C data subject notice: not calculated (a field is missing or inconsistent).", s4No: "(d) Line C data subject notice: not applicable (established that no personal data was compromised).",
          s4Pend: "(d) Line C data subject notice: still being established; if the Article 12 conditions are met, handle promptly once established, with records retained.",
          s4Yes: "(d) Line C data subject notice: if the Article 12 conditions are met, immediately, with records retained; actual notice time: [complete].",
          eBlk: "line C not calculated (a field is missing or inconsistent); ", eNo: "line C: not applicable (established that no personal data was compromised).",
          ePend: "line C: still being established; if the Article 12 conditions are met, notify data subjects promptly once established.",
          eYes: "line C: personal data compromise established; if the Article 12 conditions are met, data subjects must be notified." },
        blkM: { eA: "line A not calculated (a field is missing or inconsistent); ", eB: "line B not calculated (a field is missing or inconsistent); ", eC: "line C not calculated (a field is missing or inconsistent); ",
          phone: "Line A telephone notification not calculated", b: "line B not calculated", c: "line C not calculated",
          m3d: "(d) Immediate notice to the police or other relevant authorities: line A not calculated (a field is missing or inconsistent); generate again once completed.",
          m4a: "(a) Line A telephone notice deadline: not calculated (a field is missing or inconsistent).", m4b: "(b) Line A written report deadline: not calculated (a field is missing or inconsistent).",
          m4c: "(c) Line B major personal data incident notification deadline: not calculated (a field is missing or inconsistent).", m4d: "(d) Line C data subject notice: not calculated (a field is missing or inconsistent).",
          ph: "to be completed", card: "Not calculated for this line (a field is missing or inconsistent, see the notice above); the other lines are not affected",
          docS: "Call script not produced: a line A field is missing or inconsistent (see the notice above); lines B and C are not affected.", docR: "Notification record not produced: a line B field is missing or inconsistent (see the notice above); lines A and C are not affected." } }
    };
    const D7 = (d) => new Date(2026, 11, 7, ...d);
    const TIMES = [{ id: "sameday", found: new Date(2026, 11, 7, 9, 0), conf: new Date(2026, 11, 7, 9, 30) }, { id: "crossmidnight", found: new Date(2026, 11, 7, 23, 30), conf: new Date(2026, 11, 8, 1, 0) }];
    const OCC = new Date(2026, 11, 2, 10, 0), REP = new Date(2026, 11, 9, 10, 0), LEAKV = new Date(2026, 11, 7, 14, 0), LEAKE = new Date(2026, 11, 1, 0, 0);
    const COUNTS = [["5", "0"], ["", ""], ["0", "0"], ["123456789", "7"]];
    const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const LEAKS = { blank: "", valid: iso(LEAKV), early: iso(LEAKE) };
    const parseCardsOf = (rr) => [...un(rr.els.lines.innerHTML).matchAll(/<div class="line([^"]*)"><p class="ln">([\s\S]*?)<\/p><p class="lt">([\s\S]*?)<\/p><p class="lc">([\s\S]*?)<\/p>(?:<p class="lnote">([\s\S]*?)<\/p>)?<\/div>/g)]
      .map((m) => ({ cls: m[1], name: m[2], text: m[3], lc: m[4], note: m[5] || "" }));
    // Independence: every blocked line shows "not calculated" and nothing else about itself; every other line, panel and memo sentence is identical to the unblocked twin
    // v2.14: whole-line / whole-segment exact checks of the memo C conclusion against fixed constants; an appended extra sentence, in either direction, is rejected
    const exactC = (MC, cls, sline, s4l, eline, memoText, tag, note, pre) => {
      const s4w = { blk: MC.s4Blk, no: MC.s4No, pend: MC.s4Pend, yes: MC.s4Yes }[cls];
      const stw = { blk: MC.stMark, no: MC.stNo, pend: MC.stPend, yes: MC.stYes }[cls];
      const ew = { blk: MC.eBlk, no: MC.eNo, pend: MC.ePend, yes: MC.eYes }[cls];
      if (s4l !== s4w) note(pre + "a memo section-4 C line is not exactly the expected sentence", `${tag} want=${s4w} got=${s4l.slice(0, 200)}`);
      if (!sline.endsWith(MC.stSep + MC.stName + stw + MC.stEnd)) note(pre + "b memo status-line C segment is not exactly the expected text", `${tag} want tail=${MC.stSep + MC.stName + stw + MC.stEnd} got=${sline.slice(-160)}`);
      if (!MC.pol.some((p) => eline.endsWith((ew + p).trimEnd()))) note(pre + "c memo premise-line C segment is not exactly the expected text", `${tag} want=${ew} got=${eline.slice(-200)}`);
      { // v2.16 whitelist for the whole premise line: head + one fixed A sentence + one fixed B sentence + the expected C sentence + a fixed police sentence, nothing else
        const okE = MC.eAset.some((a) => MC.eBset.some((b) => MC.pol.some((p) => eline === (MC.eHead + a + b + ew + p).trimEnd())));
        if (!okE) note(pre + "j memo premise line is not built only from the fixed segments", `${tag} :: ${eline.slice(0, 260)}`);
      }
      // whole-memo scan against fixed constants: the expected class's three C sentences occur exactly once each, no other class's sentence occurs, and once the expected ones are removed no other text in the memo may speak about the data subject notice or about line C
      {
        const triple = (c) => [MC.stSep + MC.stName + { blk: MC.stMark, no: MC.stNo, pend: MC.stPend, yes: MC.stYes }[c] + MC.stEnd, { blk: MC.s4Blk, no: MC.s4No, pend: MC.s4Pend, yes: MC.s4Yes }[c], { blk: MC.eBlk, no: MC.eNo, pend: MC.ePend, yes: MC.eYes }[c].trimEnd()];
        for (const c of ["blk", "no", "pend", "yes"]) triple(c).forEach((t, i) => { const n = memoText.split(t).length - 1; if (n !== (c === cls ? 1 : 0)) note(pre + "e memo C sentence count wrong (" + c + " #" + i + (c === cls ? " expected once" : " must not appear") + ")", `${tag} n=${n} :: ${t.slice(0, 60)}`); });
        let rest = memoText; for (const t of triple(cls)) rest = rest.replace(t, "");
        const hit = rest.match(MC.cTalk); if (hit) note(pre + "f memo has an extra statement about line C or the data subject notice", `${tag} :: ${rest.slice(Math.max(0, hit.index - 30), hit.index + 60).replace(/\n/g, "|")}`);
      }
      // v2.16 whitelist: the whole status line must be built only from fixed constants, every line name appears at most once per memo line, and the memo's lines keep the fixed line shapes
      {
        const stc = cls === "blk" ? MC.stMark : { no: MC.stNo, pend: MC.stPend, yes: MC.stYes }[cls];
        const okLine = MC.A_SET.some((a) => MC.B_SET.some((b) => sline === MC.stPre + MC.stA + a + MC.stB + b + MC.stC + stc + MC.stEnd));
        if (!okLine) note(pre + "g memo status line is not built only from the fixed segments", `${tag} :: ${sline.slice(0, 220)}`);
        const lines = memoText.split("\n");
        const cnt2 = {}; lines.forEach((l) => { const k = l.trim().slice(0, 12); if (k) cnt2[k] = (cnt2[k] || 0) + 1; });
        if (process.env.DUMPKEYS) { (global.__KEYS = global.__KEYS || {})[MC.lang] = global.__KEYS[MC.lang] || { n: 0, k: {} }; const G = global.__KEYS[MC.lang]; G.n++; for (const k of Object.keys(G.k)) if (!(k in cnt2)) G.k[k][0] = 0; for (const k of Object.keys(cnt2)) { const e = G.k[k]; if (!e) G.k[k] = [G.n === 1 ? cnt2[k] : 0, cnt2[k]]; else { e[0] = Math.min(e[0], cnt2[k]); e[1] = Math.max(e[1], cnt2[k]); } } }
        else if (MC.keys) {
          for (const k of Object.keys(cnt2)) { const a = MC.keys[k]; if (!a) note(pre + "i memo has a line of an unknown shape", `${tag} :: ${k}`); else if (cnt2[k] < a[0] || cnt2[k] > a[1]) note(pre + "i memo line shape occurs the wrong number of times", `${tag} :: ${k} x${cnt2[k]}`); }
          for (const k of Object.keys(MC.keys)) if (MC.keys[k][0] > 0 && !(k in cnt2)) note(pre + "i memo lacks a required line", `${tag} :: ${k}`);
        }
      }
      if (MC.dupRe.test(memoText)) note(pre + "d memo repeats a line name", `${tag} :: ${(memoText.match(MC.dupRe) || [""])[0]}`);
    };
    const indepCheck = (r, tw, bl, tag, note, pd, X) => {
      const BM = X.blkM;
      const any = bl.A || bl.B || bl.C;
      const al = r.el("alert"), alH = un(al.innerHTML);
      const li = [...alH.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
      if (any ? (al.hidden !== false || !alH.includes(vm.runInContext("T().missHeadPart", r.ctx)) || li.length !== r.miss.length || li.some((t, i) => t !== r.miss[i])) : al.hidden !== true) note("I1 alert wrong for a partial block", `${tag} :: ${alH.slice(0, 120)}`);
      const cs = parseCardsOf(r), ts = parseCardsOf(tw);
      if (cs.length !== 4 || ts.length !== 4) { note("I2 not 4 cards", tag); return; }
      const same = (i) => cs[i].cls === ts[i].cls && cs[i].name === ts[i].name && cs[i].text === ts[i].text && cs[i].lc === ts[i].lc && cs[i].note === ts[i].note;
      const isBlk = (i) => /\boff\b/.test(cs[i].cls) && cs[i].text === BM.card && cs[i].lc === "—" && !cs[i].note && !/\d{4}-\d\d-\d\d/.test(cs[i].text + cs[i].lc);
      [[0, "A"], [1, "A"], [2, "B"], [3, "C"]].forEach(([i, k]) => { if (bl[k] ? !isBlk(i) : !same(i)) note(`I3${k} line ${k} card wrong (blocked=${bl[k]})`, `${tag} i=${i} :: ${cs[i].lc}`); });
      const pre = [...un(r.els.output.innerHTML).matchAll(/<pre>([\s\S]*?)<\/pre>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
      const oh2 = r.els.output.innerHTML, O = r.OUT, OT = tw.OUT;
      if (bl.A) { if (O.script !== "" || !oh2.includes(BM.docS)) note("I5 script not withheld cleanly when A is blocked", tag); }
      else if (O.script !== OT.script || !pre.includes(O.script)) note("I5b script changed or missing although A is not blocked", tag);
      if (bl.B) { if (O.record !== "" || !oh2.includes(BM.docR)) note("I6 record not withheld cleanly when B is blocked", tag); }
      else if (O.record !== OT.record || !pre.includes(O.record)) note("I6b record changed or missing although B is not blocked", tag);
      if (pre.length !== 3 - (bl.A ? 1 : 0) - (bl.B ? 1 : 0) || !pre.includes(O.memo)) note("I7 wrong number of panels or memo not shown", `${tag} n=${pre.length}`);
      const ml = O.memo.split("\n").filter((l) => !l.includes(X.basis.key)), mt = OT.memo.split("\n").filter((l) => !l.includes(X.basis.key)).filter((l) => !(bl.A && tw.L.a2.manualNote && l.trim() === tw.L.a2.manualNote.trim()));
      if (ml.length !== mt.length) { note("I8 memo has a different number of lines", `${tag} ${ml.length} vs ${mt.length}`); return; }
      const diff = ml.map((l, i) => (l !== mt[i] ? i : -1)).filter((i) => i >= 0);
      const MK = { A: [BM.eA, BM.phone, BM.m3d, BM.m4a, BM.m4b], B: [BM.eB, BM.b, BM.m4c], C: [BM.eC, BM.c, BM.m4d] };
      for (const k of ["A", "B", "C"]) MK[k] = MK[k].filter((m) => typeof m === "string" && m);
      const want = (bl.A ? 4 : 0) + (any ? 2 : 0) + (bl.B ? 1 : 0) + (bl.C ? 1 : 0);
      if (diff.length !== want) note("I8b memo changed other than on the blocked lines", `${tag} changed=${diff.length} want ${want}`);
      const changed = diff.map((i) => ml[i]).join("\n");
      for (const k of ["A", "B", "C"]) for (const m of MK[k]) if (changed.includes(m) !== bl[k]) note(`I8c memo note of line ${k} ${bl[k] ? "missing" : "present although the line is not blocked"}`, `${tag} :: ${m.slice(0, 40)}`);
      // line-precise markers: the short status markers are substrings of the premise markers, so they must be checked on their own lines
      const eline = ml.find((l) => /^\(e\) |^（五）/.test(l.trim())) || "";
      const sline = ml.find((l) => X.statusRe.test(l.trim())) || "";
      for (const [k, m] of [["A", BM.eA], ["B", BM.eB], ["C", BM.eC]]) if (eline.includes(m) !== bl[k]) note(`I8e premise line shows line ${k} ${bl[k] ? "as calculated although blocked" : "as blocked although calculated"}`, `${tag} :: ${eline.slice(0, 120)}`);
      for (const [k, m] of [["A", BM.phone], ["B", BM.b], ["C", BM.c]]) if (sline.includes(m) !== bl[k]) note(`I8f status line shows line ${k} ${bl[k] ? "as calculated although blocked" : "as blocked although calculated"}`, `${tag} :: ${sline.slice(0, 120)}`);
      // v2.13: sentence-by-sentence C-line conclusion against fixed constants, also under a partial block (twin equality alone cannot catch a C text written backwards)
      {
        const MC = X.memoC, wantC = bl.C ? "blk" : pd === "yes" ? "yes" : pd === "no" ? "no" : "pend";
        const clsC = (line, cands) => { const hit = cands.filter(([k, s]) => line.includes(s)); return hit.length === 1 ? hit[0][0] : "ambiguous:" + hit.length; };
        const s4l = (ml.find((l) => /^\(d\) Line C |^（四）C 線/.test(l.trim())) || "").trim();
        const w1 = clsC(sline, [["blk", MC.stBlk], ["no", MC.stNo], ["pend", MC.stPend], ["yes", MC.stYes]]);
        const w2 = clsC(s4l, [["blk", MC.s4Blk], ["no", MC.s4No], ["pend", MC.s4Pend], ["yes", MC.s4Yes]]);
        const w3 = clsC(eline, [["blk", MC.eBlk], ["no", MC.eNo], ["pend", MC.ePend], ["yes", MC.eYes]]);
        if (w1 !== wantC) note("I10a memo status-line C conclusion does not follow the compromise status under a partial block", `${tag} want=${wantC} got=${w1} :: ${sline.slice(0, 140)}`);
        if (w2 !== wantC) note("I10b memo section-4 C conclusion does not follow the compromise status under a partial block", `${tag} want=${wantC} got=${w2} :: ${s4l.slice(0, 140)}`);
        if (w3 !== wantC) note("I10c memo premise-line C conclusion does not follow the compromise status under a partial block", `${tag} want=${wantC} got=${w3} :: ${eline.slice(0, 140)}`);
        exactC(MC, wantC, sline.trim(), s4l, eline.trim(), ml.join("\n"), tag, note, "I11");
      }
      for (const i of diff) if (![].concat(MK.A, MK.B, MK.C).some((m) => ml[i].includes(m)) && !(bl.A && ml[i].includes("〔" + BM.ph + "〕"))) note("I8d changed memo line is not a blocked-line note", `${tag} :: ${ml[i].slice(0, 100)}`);
      [[0, "A"], [1, "A"], [2, "B"], [3, "C"]].forEach(([i, k]) => { if (bl[k] && /\d{4}-\d\d-\d\d/.test(ts[i].lc) && (O.memo.includes(ts[i].lc) || oh2.includes(ts[i].lc))) note("I9 blocked line's date still shown", `${tag} :: ${ts[i].lc}`); });
    };
    // Defects shared by every line: the whole output is withheld and nothing stale survives
    const fullBlockCheck = (r, tag, note) => {
      r.els.lines.innerHTML = '<div class="line"><p class="lc">2026-12-10 STALE</p></div>';
      r.els.output.innerHTML = '<div class="doc"><pre>STALE</pre></div>';
      r.el("alert").hidden = true; r.el("alert").innerHTML = "STALE";
      vm.runInContext("generate()", r.ctx);
      const O = vm.runInContext("OUT", r.ctx);
      if (O.script || O.record || O.memo) note("B2 blocked combo still produced drafts", tag);
      const al = r.el("alert"), alH = un(al.innerHTML);
      if (al.hidden !== false) note("B3 blocked combo shows no alert", tag);
      const li = [...alH.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
      if (li.length !== r.miss.length || li.some((t, i) => t !== r.miss[i]) || !alH.includes(vm.runInContext("T().missHead", r.ctx))) note("B3b alert text is not the missing-field list", `${tag} :: ${alH.slice(0, 160)}`);
      const lh = r.els.lines.innerHTML;
      if (cnt(lh, '<p class="lc">—</p>') !== 4 || /\d{4}-\d\d-\d\d/.test(lh)) note("B5 deadline cards not cleared after block", `${tag} :: ${lh.slice(0, 120)}`);
      const oh = r.els.output.innerHTML; if (oh.includes("STALE") || lh.includes("STALE") || un(al.innerHTML).includes("STALE")) note("B7 stale content survives a blocked generate", tag);
      if (!oh.includes(vm.runInContext("T().emptyMissing", r.ctx)) || oh.includes('class="doc"')) note("B6 output panel not cleared after block", tag);
    };
    const viol = {}; let combos = 0, blockedSeen = 0, blockedExp = 0, rendered = 0, partialSeen = 0, partialExp = 0;
    const note = (k, d) => { (viol[k] = viol[k] || []).push(d); };
    const list = [];
    for (const lang of ["zh", "en"]) for (const sector of ["ins", "bank"])
      for (const harm of ["yes", "no", "pending"]) for (const impact of (sector === "ins" ? ["yes", "no", "pending"] : [""]))
        for (const occurSet of [false, true]) for (const repSet of (sector === "bank" ? [false, true] : [false]))
          for (const pd of ["yes", "no", "pending"]) for (const major of [true, false]) for (const leak of ["blank", "valid", "early"])
            for (const tm of TIMES) for (const cn of COUNTS) for (const cfm of ["ok", "blank"])
              list.push({ lang, sector, harm, impact, occurSet, repSet, pd, major, leak, tm, cn, cfm });
    // v2.18: every deadline that is printed in a draft must be followed, in the same draft, by the input value it was counted from, named as such
    const basisCheck = (r, c, tag, note) => {
      const { lang, sector, harm, impact, occurSet, repSet, pd, major, leak, tm, cfm } = c, X = LIT[lang], BS = X.basis;
      const aBlk = cfm === "blank", bBlk = (pd === "no" && major) || (leak === "early" && occurSet && pd !== "no");
      const aOff = sector === "ins" ? impact === "no" : harm === "no";
      const T = (tpl, t) => tpl.split("{t}").join(t);
      const exp = { script: [], record: [], memo: [] };
      let a1 = null, a2 = null, bb = null;
      if (!aBlk && !aOff && harm !== "no") a1 = T(BS.a1, dtW(tm.conf, lang));
      if (!aBlk && !aOff) a2 = sector === "ins" ? (occurSet ? T(BS.a2k_ins, dtW(OCC, lang)) : T(BS.a2u_ins, dtW(tm.found, lang))) : (repSet ? T(BS.a2k_bank, dtW(REP, lang)) : T(BS.a2u_bank, dtW(tm.conf, lang)));
      if (!bBlk && !(pd === "no" && !major)) bb = LEAKS[leak] ? T(BS.bl, dtW(leak === "valid" ? LEAKV : LEAKE, lang)) : T(BS.bf, dtW(tm.found, lang));
      if (a1) { exp.script.push(a1); exp.memo.push(a1); }
      if (a2) { exp.script.push(a2); exp.memo.push(a2); }
      if (bb) { exp.record.push(bb); exp.memo.push(bb); }
      for (const k of ["script", "record", "memo"]) {
        const lines = String(r.OUT[k]).split("\n").map((l) => l.trim());
        const have = lines.filter((l) => l.includes(BS.key));
        const want = exp[k];
        if (r.OUT[k] === "" && want.length) { continue; }
        if (have.length !== want.length || want.some((w) => lines.filter((l) => l === w).length !== 1)) note("K1 deadline basis lines of the " + k + " are not exactly the expected ones", `${tag} want=${want.join(" | ")} got=${have.join(" | ")}`);
      }
      { // the deadline cards on screen carry the same basis lines
        const lh = r.els.lines.innerHTML, cardBases = [...lh.matchAll(/<p class="lbase">([\s\S]*?)<\/p>/g)].map((m) => un(m[1]));
        const wantC = [a1, a2, bb].filter(Boolean);
        if (cardBases.length !== wantC.length || wantC.some((w) => cardBases.filter((x) => x === w).length !== 1)) note("K4 deadline cards do not carry the basis lines", `${tag} want=${wantC.join(" | ")} got=${cardBases.join(" | ")}`);
      }
      // the printed deadline sits in the same draft as its basis: script A1/A2, memo A1/A2/B, record B
      if (sector === "bank" && repSet && !aBlk && !aOff) {
        const cl = String(r.OUT.script).split("\n").find((l) => l.startsWith(BS.call)) || "";
        if (cl !== BS.call + dtW(REP, lang) + BS.callrep) note("K2 bank call time line does not carry the entered actual notice time", `${tag} got=${cl}`);
      } else if (!aBlk && !aOff && r.OUT.script) {
        const cl = String(r.OUT.script).split("\n").find((l) => l.startsWith(BS.call)) || "";
        if (cl.includes(BS.callrep.trim())) note("K3 call time line claims an entered notice time that was not entered", `${tag} got=${cl}`);
      }
    };
    // every run visits every combination in a fixed order, mutation runs included: no sampling, no early stop
    for (const c of list) {
      combos++;
      const { lang, sector, harm, impact, occurSet, repSet, pd, major, leak, tm, cn, cfm } = c, X = LIT[lang];
      const FOUND = tm.found, CONF = tm.conf;
      const tag = `${lang}/${sector}/h=${harm}/i=${impact || "-"}/occ=${occurSet}/rep=${repSet}/pd=${pd}/maj=${major}/leak=${leak}/t=${tm.id}/n=${cn.join(",")}/cfm=${cfm}`;
      const baseO = { lang, sector, harm, impact, pd, major, leak: LEAKS[leak], found: iso(FOUND), confirm: cfm === "blank" ? "" : iso(CONF), occur: occurSet ? iso(OCC) : "", report: repSet ? iso(REP) : "", type: X.kindLeak, ng: cn[0], ns: cn[1] };
      const r = run({ ...baseO, reuse: "main" });
      // ---- blocking oracle (and what a blocked state must look like on screen)
      const aBlk = cfm === "blank", bBlk = (pd === "no" && major) || (leak === "early" && occurSet && pd !== "no");
      const expBlock = false;
      if (aBlk || bBlk) partialExp++;
      if (expBlock) blockedExp++;
      if (!r.miss.length || !(r.miss.c || []).length) basisCheck(r, c, tag, note);
      if (!!r.miss.length !== (aBlk || bBlk) || (r.miss.a || []).length > 0 !== aBlk || (r.miss.b || []).length > 0 !== bBlk || (r.miss.c || []).length > 0) { note("B1 block decision wrong", tag + " miss=" + r.miss.join("|") + " a=" + (r.miss.a || []).length + " b=" + (r.miss.b || []).length); continue; }
      const parseCards = parseCardsOf;
      if (aBlk || bBlk) {
        partialSeen++;
        const tw = run({ ...baseO, confirm: iso(CONF), leak: leak === "early" && occurSet && pd !== "no" ? "" : LEAKS[leak], major: pd === "no" && major ? false : major, reuse: "twin" });
        if (tw.miss.length) { note("I0 twin of a partial combination is blocked", tag); continue; }
        indepCheck(r, tw, { A: aBlk, B: bBlk, C: false }, tag, note, pd, X);
        continue;
      }
      rendered++;
      const lines = parseCards(r);
      if (lines.length !== 4) { note("S0 screen has not 4 cards", tag); continue; }
      const [cA1, cA2, cB, cC] = lines;
      const S = r.OUT.script, R = r.OUT.record, M = r.OUT.memo;
      // rendered panel text must equal the drafts (script, record AND memo), tags stripped
      const pre = [...un(r.els.output.innerHTML).matchAll(/<pre>([\s\S]*?)<\/pre>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
      if (pre.length !== 3 || pre[0] !== S || pre[1] !== R || pre[2] !== M) note("J4 rendered panels differ from drafts", `${tag} n=${pre.length} ${pre.map((p, i) => p === [S, R, M][i]).join(",")}`);
      const memoL = M.split("\n"), recL = R.split("\n");
      const mline = (re) => memoL.find((l) => re.test(l.trim())) || "";
      const rline = (re) => recL.find((l) => re.test(l)) || "";
      const recHas = (t) => recL.filter((l) => l === t).length;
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
      // A2: base = occurrence (insurer) / actual report time (bank); stand-in = discovery (insurer) / confirmation (bank)
      const a2Known = sector === "ins" ? occurSet : repSet;
      const a2BaseDate = sector === "ins" ? (occurSet ? OCC : FOUND) : (repSet ? REP : CONF);
      const a2dt = addBiz(a2BaseDate, 7), a2d = dayS(a2dt);
      const wantMark = aPendSt ? 1 : 0;
      if (aOff) { if (cA2.lc !== X.na) note("A2 screen off", `${tag} got=${cA2.lc}`); }
      else {
        const pre2 = a2d + X.a2suf(a2dt);
        if (!cA2.lc.startsWith(pre2)) note("A2 screen date", `${tag} exp=${pre2} got=${cA2.lc}`);
        else {
          let rest = cA2.lc.slice(pre2.length);
          const hasMark = cnt(rest, X.aMark);
          if (hasMark !== wantMark) note("A2 screen mark count", `${tag} want=${wantMark} got=${hasMark} :: ${cA2.lc}`);
          rest = rest.split(X.aMark).join("");
          const hasManual = X.manual.test(rest); if (hasManual === a2Known) note("A2 screen manual flag", `${tag} known=${a2Known} :: ${cA2.lc}`);
          rest = rest.replace(/（[^（）]*需人工覆核）| \([^()]*manual review needed\)/, "");
          if (rest !== "") note("A2 screen residue", `${tag} :: ${rest}`);
        }
        const m4b = mline(X.m4b); if (!m4b.includes(pre2) || cnt(m4b, X.trig) !== wantMark) note("A2 memo date/mark", `${tag} want=${wantMark} :: ${m4b.slice(0, 160)}`);
      }
      if (aOff && (cnt(cA1.lc + cA2.lc, X.trig) || /\d\d:\d\d/.test(cA1.lc))) note("A off residue on screen", tag);
      // ---- wording rules (fast / 30 min) across surfaces
      for (const [k, t] of Object.entries({ screenNote: cA1.note, script: S })) {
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
      // ---- form hint follows the assessment state
      {
        const hd = vm.runInContext('typeof harmDefText === "function" ? harmDefText(T()) : T().harm_def', r.ctx);
        if (sector === "bank") { r.el("f_impact").value = ["yes", "no", "pending", ""][COUNTS.indexOf(cn)]; const hb = vm.runInContext('typeof harmDefText === "function" ? harmDefText(T()) : T().harm_def', r.ctx); if (hb !== vm.runInContext("T().harm_def", r.ctx) || !hb.includes(X.hdBankNo)) note("H6 bank hint changes with a stale insurer impact value", `${tag} :: ${hb.slice(0, 80)}`); }
        { const ie = r.el("f_impact"); if (typeof ie.handlers.change === "function") { r.el("t_harm_def").textContent = ""; ie.handlers.change.call(ie); if (r.el("t_harm_def").textContent !== hd) note("H5 hint not refreshed when impact changes", tag); } else if (sector === "ins") note("H5b no change handler on impact", tag); }
        if (hd.includes(X.hdOld)) note("H1 hint still says No only needs prompt notice", tag);
        if (sector === "ins") {
          const want = impact === "yes" ? X.hdYes : impact === "no" ? X.hdNo : X.hdPend;
          if (!hd.includes(want)) note("H2 insurer hint does not follow impact state", `${tag} want ${want} :: ${hd.slice(0, 100)}`);
          if (impact !== "yes" && hd.includes(X.hdYes)) note("H3 hint treats event as major while impact is " + impact, tag);
        } else if (!hd.includes(X.hdBankNo)) note("H4 bank hint lacks item 7 explanation", tag);
      }
      // ---- phone script: the personal data count line follows the compromise status
      if (!aOff) {
        const gA = pd === "yes" ? (cn[0] || X.unknown) : X.unknown, gB = pd === "yes" ? (cn[1] || X.unknown) : X.unknown;
        const wantPd = pd === "no" ? (lang === "zh" ? "涉及個人資料：不適用（已查明沒有個資受侵害）。" : "Personal data involved: not applicable (established that no personal data was compromised).")
          : (lang === "zh" ? `涉及個人資料：一般個資 ${gA} 筆、特種個資 ${gB} 筆。` : `Personal data involved: ${gA} general records, ${gB} sensitive records.`);
        if (S.split("\n").filter((l) => l.trim() === wantPd).length !== 1) note("S1 phone script personal data count line", `${tag} want ${wantPd}`);
      }
      // ---- urgent styling: the card class must follow the state
      if (/urgent/.test(cA1.cls) !== (!aOff && harm !== "no")) note("U1 A1 card urgent class", `${tag} cls=${cA1.cls}`);
      if (/urgent/.test(cB.cls) !== major) note("U2 B card urgent class", `${tag} cls=${cB.cls}`);
      if (/urgent/.test(cA2.cls) || /urgent/.test(cC.cls)) note("U3 A2/C card must not be urgent", tag);
      // ---- oracle B
      const bBase = leak === "valid" ? LEAKV : leak === "early" ? LEAKE : FOUND;
      const bDt = dtW(new Date(bBase.getTime() + 72 * 3600000), lang);
      const bLeak = leak !== "blank";
      const m4c = mline(X.m4c);
      if (pd === "no") {
        if (cB.lc !== X.na) note("B screen pd=no", `${tag} got=${cB.lc}`);
        if (/\d{4}-\d\d-\d\d \d\d:\d\d/.test(cB.lc + cB.note + m4c) || cnt(m4c, X.trig)) note("B pd=no residue", tag);
        if (!m4c.includes(X.na)) note("B memo pd=no not n/a", `${tag} :: ${m4c}`);
        if (R.includes(dayS(new Date(bBase.getTime() + 72 * 3600000))) || R.includes(X.leakLine) || recL.some((l) => X.rec72re.test(l) && /□是|□Yes/.test(l))) note("B record pd=no residue", tag);
      } else {
        const clarB = major && pd === "pending";
        const wantB = (major ? bDt : bDt + X.bMark) + (clarB ? X.clarMark : "") + (major && !bLeak ? X.bStandMark : "");
        if (cB.lc !== wantB) note("B screen cutoff/mark", `${tag} exp=${wantB} got=${cB.lc}`);
        if (!m4c.includes(bDt) || cnt(m4c, X.trig) !== (major ? 0 : 1)) note("B memo date/mark", `${tag} :: ${m4c.slice(0, 200)}`);
        const baseT = bLeak ? X.leakPh : X.foundPh;
        if (!cB.note.includes(dtS(bBase))) note("B screen note names wrong/no start time", `${tag} want ${dtS(bBase)} :: ${cB.note.slice(0, 160)}`);
        if (bLeak ? !(cB.note.includes(X.leakPh)) || cB.note.includes(X.notEntered) : !(cB.note.includes(X.notEntered) && cB.note.includes(X.foundPh))) note("B screen note start field", `${tag} :: ${cB.note.slice(0, 200)}`);
        if (!m4c.includes(baseT) && !(major && !bLeak)) note("B memo start field", `${tag} :: ${m4c.slice(0, 200)}`);
        if (bLeak && m4c.includes(X.stand)) note("B memo stand-in with leak time", tag);
        if (cnt(m4c, X.bStandMark) !== (major && !bLeak ? 1 : 0)) note("B2s memo: provisional mark for a stand-in start", `${tag} :: ${m4c.slice(0, 200)}`);
        if (cnt(R, X.bStandMark) !== (major && !bLeak ? 1 : 0)) note("B3s record: provisional mark for a stand-in start", tag);
        if (cnt(S, X.bStandMark) !== 0) note("B4s script carries a line B mark", tag);
        const due = recL.filter((l) => l.includes(bDt));
        if (due.length !== 1) note("B record date lines", `${tag} n=${due.length}`);
        else {
          if (!major && (cnt(due[0], X.trig) !== 1 || !due[0].includes(baseT))) note("B record mark/start", `${tag} :: ${due[0].slice(0, 160)}`);
          if (major && cnt(due[0], X.trig) !== 0) note("B record mark on a triggered line", tag);
        }
        const leakRec = rline(new RegExp("^" + X.leakLine.replace(/[()]/g, "\\$&")));
        if (bLeak ? leakRec !== X.leakLine + dtW(bBase, lang) : leakRec !== "") note("B record leak line", `${tag} :: ${leakRec}`);
        // ---- B x C reconciliation: major ticked while compromise is still being established
        const eHead = mline(/^\(e\) |^（五）/);
        if (clarB) {
          if (!cB.text.includes(X.clar)) note("R1 screen B text does not ask to reconcile", `${tag} :: ${cB.text.slice(0, 120)}`);
          if (!eHead.includes(X.eBclar) || eHead.includes(X.eBon)) note("R2 memo says B applies as fact while compromise pending", `${tag} :: ${eHead.slice(0, 160)}`);
          if (!st.includes(X.clarMemo)) note("R3 memo status line lacks reconcile note", `${tag} :: ${st.slice(0, 160)}`);
          if (!recL.some((l) => l.startsWith(X.clarRec))) note("R4 record lacks reconcile note", tag);
          if (cnt(R, X.clarRec) !== 1) note("R4b record reconcile note not exactly once", tag);
        } else {
          if (cB.text.includes(X.clar) || cB.lc.includes(X.clar) || eHead.includes(X.eBclar) || R.includes(X.clarRec) || st.includes(X.clarMemo)) note("R5 reconcile note outside its state", tag);
          if (major && pd === "yes" && !eHead.includes(X.eBon)) note("R6 memo lacks B applies when compromise established", tag);
        }
        if (major ? recHas(X.rec72) !== 1 : recHas(X.rec72) !== 1) note("B record 72h question line", tag);
      }
      // ---- oracle C
      const eC = pd === "no" ? X.na : pd === "yes" ? X.cYes : X.cPend;
      if (cC.lc !== eC) note("C screen", `${tag} exp=${eC} got=${cC.lc}`);
      if (X.web.test(R + S + M)) note("C website notice listed", tag);
      const notifyI = recL.findIndex((l) => l.includes(X.actual));
      if (pd === "no") {
        if (notifyI >= 0 || !R.includes(X.notifyNo)) note("C record pd=no notify", tag);
        if (!memoL.some((l) => l.includes(X.na) && /C/.test(l))) note("C memo pd=no", tag);
        if (recL.filter((l) => l.includes(X.pdNoLine)).length !== 1) note("C record pd=no preparatory note", tag);
      } else {
        if (notifyI < 0 || R.includes(X.notifyNo)) note("C record notify timing", tag);
        const yesRe = lang === "zh" ? /已查明個資受侵害/ : /compromise established/, pendRe = lang === "zh" ? /待查明個資是否受侵害/ : /still being established/;
        const tl = recL[notifyI] || "";
        if (pd === "yes" ? !yesRe.test(tl) : (!pendRe.test(tl) || yesRe.test(tl))) note("C record timing wording vs pd", `${tag} :: ${tl.slice(0, 100)}`);
        if (recL.some((l) => l.includes(X.pdNoLine))) note("C record shows pd=no note outside pd=no", tag);
      }
      // ---- memo C conclusion, checked independently of the page branches in all three places it appears; v2.13: oracle strings are fixed constants in this harness, never read from the page
      {
        const MC = X.memoC;
        const wantC = pd === "yes" ? "yes" : pd === "no" ? "no" : "pend";
        const m4dL = mline(/^\(d\) Line C |^（四）C 線/).trim();
        const eline = mline(/^\(e\) |^（五）/).trim();
        const cls1 = (line, cands) => { const hit = cands.filter(([k, s]) => line.includes(s)); return hit.length === 1 ? hit[0][0] : "ambiguous:" + hit.length; };
        const g1 = cls1(st, [["blk", MC.stBlk], ["no", MC.stNo], ["pend", MC.stPend], ["yes", MC.stYes]]);
        const g2 = cls1(m4dL, [["blk", MC.s4Blk], ["no", MC.s4No], ["pend", MC.s4Pend], ["yes", MC.s4Yes]]);
        const g3 = cls1(eline, [["blk", MC.eBlk], ["no", MC.eNo], ["pend", MC.ePend], ["yes", MC.eYes]]);
        if (g1 !== wantC) note("C1 memo status-line C conclusion does not follow pd", `${tag} want=${wantC} got=${g1} :: ${st.slice(0, 140)}`);
        if (g2 !== wantC) note("C2 memo section-4 C conclusion does not follow pd", `${tag} want=${wantC} got=${g2} :: ${m4dL.slice(0, 140)}`);
        if (g3 !== wantC) note("C3 memo premise-line C conclusion does not follow pd", `${tag} want=${wantC} got=${g3} :: ${eline.slice(0, 140)}`);
        exactC(MC, wantC, st.trim(), m4dL, eline, M, tag, note, "C4");
      }
      // ---- record: occurrence/discovery lines
      if (occurSet) { if (recHas(X.whenSet(OCC)) !== 1 || R.includes(X.whenNo)) note("T1 record occurrence line", tag); }
      else if (recHas(X.whenNo) !== 1 || recHas(X.foundRef(FOUND)) !== 1) note("T2 record occurrence/discovery lines", tag);
      // ---- record: kind boxes and counts vs compromise status (exact lines)
      const kl = rline(new RegExp("^" + X.kindLine)), tl2 = rline(new RegExp("^" + X.totalLine));
      const kinds = lang === "zh" ? ["竊取", "洩漏", "竄改", "毀損", "滅失"] : ["Theft", "Leak", "Alteration", "Destruction", "Loss"];
      const bx = (on) => on ? "■" : "□";
      const wantKind = X.kindLine + kinds.map((k, i) => bx(pd === "yes" && i === 1) + k).concat([bx(false) + X.other]).join(X.sep);
      if (kl !== wantKind) note("K0 record kind line", `${tag} exp=${wantKind} got=${kl}`);
      const ng = cn[0], ns = cn[1];
      let wantTotal;
      if (pd === "no") wantTotal = X.totalLine + X.notifyNo;
      else if (pd === "pending") wantTotal = X.totalLine + bx(false) + X.gen + " " + X.unknown + X.unit + X.sep + bx(false) + X.spe + " " + X.unknown + X.unit;
      else wantTotal = X.totalLine + bx(Number(ng) > 0) + X.gen + " " + (ng || X.unknown) + X.unit + X.sep + bx(Number(ns) > 0) + X.spe + " " + (ns || X.unknown) + X.unit;
      if (tl2 !== wantTotal) note("K1 record total-count line", `${tag} exp=${wantTotal} got=${tl2}`);
      const holdN = recL.filter((l) => (l.startsWith("※ ") || l.startsWith("* ")) && l.includes(X.hold)).length;
      if (pd === "yes" ? holdN !== 0 : (holdN !== 1 || !R.includes(lang === "zh" ? "「" + X.kindLeak + "」" : '"' + X.kindLeak + '"'))) note("K2 hold note count/content", `${tag} n=${holdN}`);
      // memo counts line
      const wantM2b = pd === "no" ? X.m2bNo : X.m2bYes(pd === "yes" ? (ng || X.unknown) : X.unknown, pd === "yes" ? (ns || X.unknown) : X.unknown);
      if (mline(X.m2b).trim() !== wantM2b) note("K3 memo counts line", `${tag} exp=${wantM2b} got=${mline(X.m2b)}`);
      // entered counts must not leak anywhere when compromise is not established
      if (pd !== "yes" && ng === "123456789" && (R + M).includes("123456789")) note("K4 entered count carried into outputs although pd=" + pd, tag);
      // ---- police / authority notice follows line A state
      {
        const eh = mline(/^\(e\) |^（五）/);
        const polOn = lang === "zh" ? "另有立即通知治安或其他有關機關之獨立義務。" : " There is also a separate duty to notify the police or other relevant authorities immediately.";
        const polPend = lang === "zh" ? "若屬重大偶發事件，另有立即通知治安或其他有關機關之獨立義務，緊急補救不待評估結果。" : " If this is a major incidental event, there is also a separate duty to notify the police or other relevant authorities immediately; emergency remedial action does not wait for the assessment.";
        const pol = (aOff ? "off" : aPendSt ? "pend" : "on");
        if (cnt(eh, polOn.trim()) !== (pol === "on" ? 1 : 0) || cnt(eh, polPend.trim()) !== (pol === "pend" ? 1 : 0)) note("P1 police-notice sentence does not follow line A state", `${tag} state=${pol} :: ${eh.slice(-160)}`);
      }
      // ---- junk
      if (/undefined|NaN|\[object/.test(all)) note("J1 junk text", tag);
      if (lang === "en" && /[\u3400-\u9fff]/.test(all)) note("J2 CJK in English output", tag);
      if (all.includes("免" + "費") || /\bfree of charge\b/i.test(all)) note("J3 forbidden word", tag);
    }
    const keys = Object.keys(viol);
    const nViol = keys.reduce((a, k) => a + viol[k].length, 0);
    // ===== Whole-system property: any combination of one defect per line (A, B, C) blocks exactly those lines and nothing else =====
    {
      const viol2 = {}; let runs = 0;
      const note2 = (k, d) => { (viol2[k] = viol2[k] || []).push(d); };
      const ADEF = { ins: [["confirm blank", { confirm: "" }], ["confirm before discovery", { confirm: "2026-12-07T08:00" }]], bank: [["confirm blank", { confirm: "" }], ["confirm before discovery", { confirm: "2026-12-07T08:00" }], ["report before confirm", { report: "2026-12-07T09:00" }]] };
      const BDEF = [["early leak", "early"], ["unreadable leak", "garbage"], ["pd=no with major", "pdno"]];
      for (const lang of ["zh", "en"]) for (const sector of ["ins", "bank"]) for (const harm of ["yes", "no", "pending"]) for (const pd of ["yes", "no", "pending"]) for (const major of [true, false])
        for (const ad of [null, ...ADEF[sector]]) for (const bd of [null, ...BDEF]) for (const cd of [false, true]) {
          let effPd = cd ? "" : pd, effMajor = major;
          if (bd && bd[1] === "pdno") { if (cd) continue; effPd = "no"; effMajor = true; }
          if (bd && bd[1] !== "pdno" && effPd === "no") continue;
          if (!bd && !cd && pd === "no" && major) continue; // base state pd=no+major is itself a contradiction; covered by the pdno defect branch
          const base = { lang, sector, harm, impact: sector === "ins" ? "yes" : "", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", occur: "2026-12-07T08:30", report: "", leak: "", pd, major, ng: "5", ns: "0" };
          const bad = { ...base, ...(ad ? ad[1] : {}), pd: effPd, major: effMajor };
          if (bd && bd[1] === "early") bad.leak = "2026-12-06T00:00";
          if (bd && bd[1] === "garbage") bad.raw = { f_leak: "garbage" };
          const good = { ...base, pd: cd ? "pending" : effPd, major: effMajor };
          if (bd && bd[1] === "pdno") good.major = false;
          const bl = { A: !!ad, B: !!bd || cd, C: cd };
          const tag = `${lang}/${sector}/h=${harm}/pd=${effPd}/maj=${effMajor}/A=${ad ? ad[0] : "-"}/B=${bd ? bd[0] : "-"}/C=${cd ? "pd missing" : "-"}`;
          const r = run({ ...bad, reuse: "main" }), tw = run({ ...good, reuse: "twin" });
          runs++;
          if (tw.miss.length) { note2("P0 twin blocked", `${tag} :: ${tw.miss.join("|")}`); continue; }
          const got = { A: (r.miss.a || []).length > 0, B: (r.miss.b || []).length > 0, C: (r.miss.c || []).length > 0 };
          if (got.A !== bl.A || got.B !== bl.B || got.C !== bl.C || r.miss.length !== (r.miss.a.length + r.miss.b.length)) { note2("P1 wrong blocked set", `${tag} got ${JSON.stringify(got)} want ${JSON.stringify(bl)} :: ${r.miss.join("|")}`); continue; }
          indepCheck(r, tw, bl, tag, note2, effPd, LIT[lang]);
        }
      const ks = Object.keys(viol2);
      check(`whole-system independence: ${runs} defect combinations, each blocks exactly its own lines (${ks.length ? ks.length + " rule groups violated" : "0 violations"})`, runs === 1554 && ks.length === 0, ks.map((k) => `${k} x${viol2[k].length}: ${viol2[k].slice(0, 2).join(" ;; ")}`).join("\n    "));
    }
    // ===== Defects shared by every line withhold everything, and nothing stale survives =====
    {
      const viol3 = {}; let n3 = 0;
      const note3 = (k, d) => { (viol3[k] = viol3[k] || []).push(d); };
      const COMMON = [["organisation blank", { org: "" }], ["discovery blank", { found: "" }], ["incident type blank", { type: "x" }, true], ["affected people blank", { count: "" }], ["occurrence after discovery", { occur: "2026-12-07T10:00" }], ["bad count while pd=yes", { pd: "yes", ng: "abc" }], ["bad special count while pd=yes", { pd: "yes", ns: "-1" }], ["bad extra holiday", { extra: "garbage line" }]];
      for (const lang of ["zh", "en"]) for (const sector of ["ins", "bank"]) for (const [name, o, skip] of COMMON) {
        if (skip) continue;
        const r = run({ lang, sector, harm: "yes", impact: sector === "ins" ? "yes" : "", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", occur: "2026-12-07T08:30", pd: "yes", major: true, ng: "5", ns: "0", ...o, reuse: "main" });
        n3++;
        const common = r.miss.length - (r.miss.a || []).length - (r.miss.b || []).length;
        if (common < 1) { note3("F0 common defect not classed as common", `${lang}/${sector}/${name}`); continue; }
        fullBlockCheck(r, `${lang}/${sector}/${name}`, note3);
      }
      const k3 = Object.keys(viol3);
      check(`common defects: ${n3} cases withhold everything and clear stale output (${k3.length ? k3.length + " rule groups violated" : "0 violations"})`, n3 === 28 && k3.length === 0, k3.map((k) => `${k} x${viol3[k].length}: ${viol3[k].slice(0, 2).join(" ;; ")}`).join("\n    "));
    }

    const expectedCombos = 2 * (9 * 2 + 3 * 2 * 2) * 3 * 2 * 3 * TIMES.length * COUNTS.length * 2;
    check(`oracle matrix: exactly ${expectedCombos} combinations`, combos === expectedCombos, `got ${combos}`);
    check(`oracle matrix: blocked combinations ${blockedExp} all verified blocked (${blockedSeen}), ${rendered} rendered`, blockedSeen === blockedExp && partialSeen === partialExp && partialExp > 0 && blockedSeen + partialSeen + rendered === combos, `exp ${blockedExp} seen ${blockedSeen} partial ${partialSeen}/${partialExp} rendered ${rendered}`);
    check(`oracle matrix: ${partialSeen} partial-block combinations (one line blocked, the others independent) all checked against their unblocked twin`, partialSeen === partialExp && partialSeen > 0);
    check(`oracle matrix: 0 violations (${nViol} found)`, keys.length === 0, keys.map((k) => `${k} x${viol[k].length}: ${viol[k].slice(0, 2).join(" ;; ")}`).join("\n    "));
  }
  // ===== v2.10: A, B and C are independent; one defective line must not blank the others =====
  {
    const base = { found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", occur: "2026-12-07T09:00", leak: "", pd: "yes", major: true, harm: "yes", impact: "yes" };
    const cls = (r) => { const a = (r.miss.a || []).length, b = (r.miss.b || []).length, c = (r.miss.c || []).length; return r.miss.length === 0 ? "none" : r.miss.length - a - b > 0 ? "common" : (a ? "A" : "") + (b ? "B" : "") + (c ? "C" : ""); };
    const T = [
      ["confirmation blank", { confirm: "" }, "A"], ["confirmation before discovery", { confirm: "2026-12-07T08:00" }, "A"], ["harm not chosen", { harm: "" }, "A"], ["impact not chosen", { impact: "" }, "A"],
      ["bank report before confirmation", { sector: "bank", impact: "", report: "2026-12-07T09:00" }, "A"],
      ["compromise status not chosen", { pd: "" }, "BC"], ["leak time earlier than the occurrence", { leak: "2026-12-06T00:00" }, "B"], ["pd=no with major ticked", { pd: "no" }, "B"], ["leak time unreadable", { raw: { f_leak: "garbage" } }, "B"],
      ["organisation blank", { org: "" }, "common"], ["discovery blank", { found: "" }, "common"], ["occurrence after discovery", { occur: "2026-12-07T10:00" }, "common"], ["affected people blank", { count: "" }, "common"],
      ["confirmation blank and pd=no with major", { confirm: "", pd: "no" }, "AB"], ["leak time earlier than occurrence while compromise is established", { leak: "2026-12-06T00:00", pd: "yes" }, "B"], ["bad personal data count while pd=no", { pd: "no", major: false, ng: "abc", ns: "x1" }, "none"], ["bad personal data count while compromise pending", { pd: "pending", ng: "abc" }, "none"], ["bad personal data count while pd=yes", { pd: "yes", ng: "abc" }, "common"],
    ];
    for (const lang of ["zh", "en"]) for (const [name, o, want] of T) {
      const r = run({ lang, ...base, ...o });
      check(`independence (${lang}): ${name} blocks only ${want}`, cls(r) === want, `got ${cls(r)} :: ${r.miss.join("|")}`);
      const nOut = (r.els.output.innerHTML.match(/<pre>/g) || []).length;
      const wantDocs = want === "common" ? 0 : 3 - (/A/.test(want) ? 1 : 0) - (/B/.test(want) ? 1 : 0);
      check(`independence (${lang}): ${name}: ${wantDocs} panels shown`, nOut === wantDocs, `got ${nOut}`);
      if (want === "A") check(`independence (${lang}): ${name}: record and line B/C cards survive`, !!r.OUT.record && !r.OUT.script && !!r.OUT.memo && !/—/.test(r.els.lines.innerHTML.split('<div class="line').slice(3).join("")), r.els.lines.innerHTML.slice(0, 200));
      if (want === "B") check(`independence (${lang}): ${name}: script and line A cards survive`, !!r.OUT.script && !r.OUT.record && !!r.OUT.memo && !/—/.test(r.els.lines.innerHTML.split('<div class="line').slice(1, 3).join("")), r.els.lines.innerHTML.slice(0, 200));
    }
  }
  // ===== v2.10: buttons, handlers and styling (what a user actually touches) =====
  for (const lang of ["zh", "en"]) {
    const ok = { lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", occur: "2026-12-07T09:00", pd: "yes", major: true, harm: "yes", impact: "yes", ng: "5", ns: "0" };
    const r = run(ok), tt = (e) => vm.runInContext(e, r.ctx), doc = r.ctx.document;
    const cards = () => (r.els.lines.innerHTML.match(/<div class="line/g) || []).length, docs = () => (r.els.output.innerHTML.match(/<pre>/g) || []).length;
    check(`UI (${lang}): Generate button is bound`, typeof r.el("btnGen").handlers.click === "function");
    r.els.output.innerHTML = ""; r.els.lines.innerHTML = ""; tt('OUT = { script:"", record:"", memo:"" }');
    if (r.el("btnGen").handlers.click) r.el("btnGen").handlers.click();
    check(`UI (${lang}): clicking Generate fills 3 panels and 4 cards`, docs() === 3 && cards() === 4, `docs ${docs()} cards ${cards()}`);
    // copy and download buttons inside the output panel
    const btn = (act, key) => ({ target: { closest: () => ({ getAttribute: (k) => (k === "data-act" ? act : key) }) } });
    check(`UI (${lang}): output panel click handler is bound`, typeof r.el("output").handlers.click === "function");
    doc.__copyOk = true; r.el("toast").textContent = "";
    if (r.el("output").handlers.click) r.el("output").handlers.click(btn("copy", "script"));
    check(`UI (${lang}): Copy puts the whole script on the clipboard path and confirms`, doc.__made && doc.__made.value === r.OUT.script ? true : (doc.__made && doc.__made.value === tt("OUT.script")), `${doc.__made && String(doc.__made.value).slice(0, 30)}`);
    check(`UI (${lang}): Copy confirmation shown`, r.el("toast").textContent === tt("T().copied"), r.el("toast").textContent);
    r.el("toast").textContent = "";
    if (r.el("output").handlers.click) r.el("output").handlers.click(btn("dl", "record"));
    check(`UI (${lang}): Download names the file and clicks it`, doc.__made && doc.__made.download === tt("T().names.record") && doc.__made.clicked === true && r.el("toast").textContent === tt("T().downloaded") + tt("T().names.record"), `${doc.__made && doc.__made.download} ${r.el("toast").textContent}`);
    // changing any field voids the output, but switching language does not use that path
    r.els.output.innerHTML = '<div class="doc"><pre>x</pre></div>';
    doc.l.input({ target: { closest: (q) => (q === ".lang" ? {} : null) } });
    check(`UI (${lang}): a language-switch event does not void the output`, tt("OUT.script") !== "");
    doc.l.input({ target: { closest: () => null } });
    check(`UI (${lang}): editing a field voids the earlier output`, tt("OUT.script") === "" && r.els.output.innerHTML.includes(tt("T().stale")), r.els.output.innerHTML.slice(0, 80));
    if (r.el("btnGen").handlers.click) r.el("btnGen").handlers.click();
    doc.l.change({ target: { closest: () => null } });
    check(`UI (${lang}): a change event also voids the output`, tt("OUT.script") === "");
    // v2.16: with line A blocked the phone script is empty but the record and the memo exist; editing must still void and flag them
    for (const [lbl, extra] of [["A only blocked", { confirm: "" }], ["A and B blocked", { confirm: "", occur: "2026-12-07T08:30", leak: "2026-12-07T08:00", pd: "yes", major: true }]]) for (const ev of ["input", "change"]) {
      const q = run({ ...ok, ...extra }), qt = (e) => vm.runInContext(e, q.ctx), qd = q.ctx.document;
      const had = qt("OUT.script") === "" && (lbl === "A only blocked" ? qt("OUT.record") !== "" : true) && qt("OUT.memo") !== "";
      q.els.output.innerHTML = '<div class="doc"><pre>x</pre></div>';
      qd.l[ev]({ target: { closest: () => null } });
      check(`UI (${lang}): ${lbl}, editing a field (${ev}) voids the record and memo that were produced`, had && qt("OUT.script") === "" && qt("OUT.record") === "" && qt("OUT.memo") === "" && q.els.output.innerHTML.includes(qt("T().stale")), `${had} ${q.els.output.innerHTML.slice(0, 60)}`);
    }
    // v2.18: the call time line carries a date only for a bank with an actual notice time entered; never for an insurer, never when nothing was entered
    for (const [sec, rp] of [["ins", "2026-12-08T12:30"], ["ins", ""], ["bank", ""], ["bank", "2026-12-08T12:30"]]) {
      const q = run({ ...ok, sector: sec, report: rp, impact: sec === "bank" ? "" : "yes" });
      const cl = String(q.OUT.script).split("\n").find((l) => l.startsWith(lang === "zh" ? "撥出時間：" : "Time of call: ")) || "";
      const hasDate = /\d{4}-\d\d-\d\d/.test(cl);
      check(`UI (${lang}): ${sec} script call time line ${rp ? "with" : "without"} an entered notice time ${sec === "bank" && rp ? "shows it" : "stays a placeholder"}`, cl !== "" && hasDate === (sec === "bank" && rp !== ""), cl);
    }
    // v2.17 (B): a clipboard request that fails later must not copy an earlier draft after the drafts were voided
    for (const scen of ["edit input", "edit change", "language switch", "A only blocked, input", "A only blocked, change", "A only blocked, language switch", "regenerate", "reset"]) {
      const blockedA = scen.startsWith("A only");
      const q = run(blockedA ? { ...ok, confirm: "" } : ok), qt = (e) => vm.runInContext(e, q.ctx), qd = q.ctx.document;
      const th = { then(fn) { this.f = fn; return this; }, catch(fn) { this.g = fn; return this; } };
      qd.__copies = []; qd.__copyOk = true; qd.execCommand = () => { qd.__copies.push(qd.__made ? qd.__made.value : null); return true; };
      qt("navigator.clipboard = { writeText: function(t){ return window.__th; } }"); q.ctx.window.__th = th;
      const key = blockedA ? "memo" : "script", old = qt("OUT." + key);
      q.el("toast").textContent = "";
      const clk = (e, a) => { const h = e.handlers.click; if (typeof h === "function") h(a); };
      clk(q.el("output"), { target: { closest: () => ({ getAttribute: (k) => (k === "data-act" ? "copy" : key) }) } });
      if (/language/.test(scen)) clk(qd.__langBtns && qd.__langBtns[lang === "zh" ? 1 : 0] || { handlers: {} }, undefined);
      else if (scen === "regenerate") { q.el("f_org").value = "Y"; qt("generate()"); }
      else if (scen === "reset") clk(q.el("btnReset"));
      else qd.l[/change/.test(scen) ? "change" : "input"]({ target: { closest: () => null } });
      if (th.g) th.g();
      check(`UI (${lang}): delayed clipboard failure after "${scen}" does not copy the old draft`, old !== "" && qd.__copies.length === 0 && q.el("toast").textContent !== qt("T().copied"), `copies=${qd.__copies.length} toast=${q.el("toast").textContent}`);
      // and a delayed success after the draft changed shows no confirmation for the old draft
      const q2 = run(blockedA ? { ...ok, confirm: "" } : ok), q2t = (e) => vm.runInContext(e, q2.ctx), d2 = q2.ctx.document;
      const th2 = { then(fn) { this.f = fn; return this; }, catch(fn) { this.g = fn; return this; } };
      q2t("navigator.clipboard = { writeText: function(t){ return window.__th; } }"); q2.ctx.window.__th = th2;
      q2.el("toast").textContent = "";
      clk(q2.el("output"), { target: { closest: () => ({ getAttribute: (k) => (k === "data-act" ? "copy" : key) }) } });
      if (/language/.test(scen)) clk(d2.__langBtns && d2.__langBtns[lang === "zh" ? 1 : 0] || { handlers: {} }, undefined); else if (scen === "regenerate") { q2.el("f_org").value = "Y"; q2t("generate()"); } else if (scen === "reset") clk(q2.el("btnReset")); else d2.l[/change/.test(scen) ? "change" : "input"]({ target: { closest: () => null } });
      if (th2.f) th2.f();
      check(`UI (${lang}): delayed clipboard success after "${scen}" shows no confirmation for the old draft`, q2.el("toast").textContent !== q2t("T().copied"), q2.el("toast").textContent);
    }
    // v2.17 (A): user text with replacement patterns and braces is kept verbatim in the memo, the phone script and the record
    {
      const vals = ["$&", "$1", "$$", "$'", "$`", "{s}", "{t}", "{o}", "a}{b", "$&$&{s}", "\uE000a"];
      const bad = [];
      let nChk = 0;
      for (const fld of ["f_org", "f_sys", "f_type", "f_data", "f_person", "f_title", "f_tel", "f_mail", "f_addr", "f_summary"]) {
        const base = run({ ...ok, raw: { [fld]: "QZQ" } });
        for (const val2 of vals) {
          const g = run({ ...ok, raw: { [fld]: val2 } });
          nChk++;
          for (const k of ["script", "record", "memo"]) {
            const want = String(base.OUT[k]).split("QZQ").join(val2);
            if (base.OUT[k] === "" || g.OUT[k] !== want) bad.push(`${lang}/${fld}/${JSON.stringify(val2)}/${k}`);
          }
        }
      }
      check(`UI (${lang}): ${nChk} special-text inputs ($&, $1, $$, $', $\`, braces) are kept verbatim in script, record and memo (${bad.length} violations)`, nChk === 110 && bad.length === 0, bad.slice(0, 4).join(" | "));
    }
    // sector switch and language buttons
    r.el("f_sector").value = "bank";
    check(`UI (${lang}): sector select is bound`, typeof r.el("f_sector").handlers.change === "function");
    if (r.el("f_sector").handlers.change) r.el("f_sector").handlers.change.call(r.el("f_sector"));
    check(`UI (${lang}): choosing the bank sector switches the rules`, tt("SECTOR") === "bank");
    const lb = doc.__langBtns;
    check(`UI (${lang}): both language buttons are bound`, !!lb && lb.length === 2 && lb.every((b) => typeof b.handlers.click === "function"));
    if (lb && lb[1].handlers.click) lb[1].handlers.click();
    check(`UI (${lang}): the English button switches the page`, tt("LANG") === "en");
    if (lb && lb[0].handlers.click) lb[0].handlers.click();
    check(`UI (${lang}): the Chinese button switches the page`, tt("LANG") === "zh");
    // reset
    r.el("btnGen").handlers.click && r.el("f_org").value;
    check(`UI (${lang}): Reset button is bound`, typeof r.el("btnReset").handlers.click === "function");
    r.el("f_org").value = "X"; r.el("f_major").checked = true;
    if (r.el("btnReset").handlers.click) r.el("btnReset").handlers.click();
    check(`UI (${lang}): Reset clears the fields, the output and the cards`, r.el("f_org").value === "" && r.el("f_major").checked === false && tt("OUT.script") === "" && r.els.output.innerHTML.includes(tt("T().empty")) && (r.els.lines.innerHTML.match(/<p class="lc">—<\/p>/g) || []).length === 4 && r.el("alert").hidden === true);
  }
  {
    const css = html.slice(html.indexOf("<style"), html.indexOf("</style>"));
    check("style: an urgent card has its own border and background", /\.line\.urgent\s*\{[^}]*border-left-color:[^;}]+[;}][^}]*background:/.test(css) || /\.line\.urgent\s*\{[^}]*background:[^}]*border-left-color/.test(css));
    check("style: an urgent card shows its date in the warning colour", /\.line\.urgent \.lc\s*\{[^}]*color:var\(--warn\)/.test(css));
    check("style: an off card is dimmed", /\.line\.off\s*\{[^}]*opacity/.test(css));
    check("style: the warning colour is defined", /--warn:\s*#[0-9a-fA-F]{3,6}/.test(css));
  }
  // ===== Validation table: every input rule, one defect at a time, with its valid neighbour =====
  {
    const base = { found: "2026-12-07T09:00", confirm: "2026-12-07T09:30" };
    let vt = 0;
    const V = (name, bad, good, re) => {
      for (const lang of ["zh", "en"]) {
        vt++;
        const b = run(Object.assign({ lang }, base, bad)), g = run(Object.assign({ lang }, base, good));
        check(`validation (${lang}): ${name}: blocked with exactly one message`, b.miss.length === 1 && (!re || re[lang].test(b.miss[0])), b.miss.join("|"));
        check(`validation (${lang}): ${name}: valid neighbour passes`, g.miss.length === 0, g.miss.join("|"));
      }
    };
    V("confirmation earlier than discovery", { confirm: "2026-12-07T08:59" }, { confirm: "2026-12-07T09:00" }, { zh: /早於發現時間/, en: /earlier than discovery/ });
    V("occurrence later than discovery", { occur: "2026-12-07T09:01" }, { occur: "2026-12-07T09:00" }, { zh: /晚於發現時間/, en: /later than discovery/ });
    V("leak time earlier than occurrence", { occur: "2026-12-07T08:00", leak: "2026-12-07T07:59" }, { occur: "2026-12-07T08:00", leak: "2026-12-07T08:00" }, { zh: /早於事件發生時間/, en: /earlier than the incident occurred/ });
    V("bank report earlier than confirmation", { sector: "bank", report: "2026-12-07T09:29" }, { sector: "bank", report: "2026-12-07T09:30" }, { zh: /早於確認時間/, en: /earlier than confirmation/ });
    for (const [fld, key] of [["general", "ng"], ["special", "ns"]]) {
      for (const bad of ["abc", "-1", "1.5", "1234567890123", "1e3"]) V(`${fld} count "${bad}"`, { [key]: bad }, { [key]: "0" });
      V(`${fld} count 12 digits`, { [key]: "1234567890123" }, { [key]: "123456789012" });
    }
    V("people count not a number", { count: "abc" }, { count: "0" });
    V("people count missing", { count: "" }, { count: "1" });
    for (const [fld, f] of [["organisation", { org: "" }], ["discovery time", { found: "" }], ["confirmation time", { confirm: "" }], ["system", { raw: { f_sys: "" } }], ["status", { raw: { f_status: "" } }], ["summary", { raw: { f_summary: "" } }], ["incident type", { raw: { f_type: "" } }], ["personal data status", { pd: "" }], ["customer harm", { harm: "" }], ["insurer impact", { impact: "" }]])
      V(`${fld} missing`, f, {});
    V("bad extra holiday line", { raw: { f_extra: "not a date" } }, { raw: { f_extra: "" } });
    check("validation table ran " + vt + " rules x 2 languages", vt >= 40, String(vt));
  }
  // ===== Fixed content: contacts, escaping, file names, carried-over fields =====
  for (const lang of ["zh", "en"]) {
    const bk = run({ lang, sector: "bank", found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", org: "ORGX", raw: { f_sys: "SYSX", f_summary: "SUMX <b>&x</b>", f_count: "1234567" } });
    const ik = run({ lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", org: "ORGX", raw: { f_sys: "SYSX", f_summary: "SUMX <b>&x</b>", f_count: "1234567" } });
    const bt = bk.L.a1.text, it = ik.L.a1.text;
    for (const c of ["02-89691294", "ebank.banking.gov.tw", "WB020W", "02-23571433", "mcr@cdic.gov.tw"]) check(`contacts (${lang}): bank text has ${c}`, bt.includes(c), bt.slice(0, 120));
    check(`contacts (${lang}): insurer text has 0963-393-283 and no bank contact`, it.includes("0963-393-283") && !it.includes("02-89691294") && !it.includes("WB020W"), it.slice(0, 120));
    for (const [k, r] of [["bank", bk], ["insurer", ik]]) {
      const oh = r.els.output.innerHTML;
      check(`escaping (${lang}/${k}): markup typed into a field is shown as text`, oh.includes("&lt;b&gt;&amp;x&lt;/b&gt;") && !oh.includes("<b>&x"), oh.slice(0, 80));
      const d = vm.runInContext("T().doc.disc", r.ctx);
      check(`disclaimer (${lang}/${k}): present in all three drafts`, r.OUT.script.includes(d) && r.OUT.record.includes(d) && r.OUT.memo.includes(d));
      check(`verification date (${lang}/${k}): shown in the legal basis line`, r.OUT.record.includes("2026-12-05") && r.OUT.memo.includes("2026-12-05"));
      check(`carried fields (${lang}/${k}): memo subject names the system, not the organisation`, r.OUT.memo.split("\n")[3].includes("SYSX") && !r.OUT.memo.split("\n")[3].includes("ORGX"), r.OUT.memo.split("\n")[3]);
      check(`carried fields (${lang}/${k}): record carries organisation, summary, status`, r.OUT.record.includes("ORGX") && r.OUT.record.includes("SUMX") && r.OUT.record.includes(vm.runInContext("T().statuses[0]", r.ctx)));
      check(`carried fields (${lang}/${k}): people count formatted with separators in record and memo`, r.OUT.record.includes("1,234,567") && r.OUT.memo.includes("1,234,567"));
      const mem = r.OUT.memo.split("\n").find((l) => l.includes("SYSX") && l.includes("2026-12-07 09:00")) || "";
      check(`carried fields (${lang}/${k}): memo facts line has discovery and confirmation time`, mem.includes("2026-12-07 09:00") && mem.includes("2026-12-07 09:30"), mem.slice(0, 160));
    }
    const nm = vm.runInContext("T().names", bk.ctx);
    check(`file names (${lang})`, lang === "zh" ? (nm.script === "電話通報腳本.txt" && nm.record === "個資侵害事故通報與紀錄表.txt" && nm.memo === "內部簽呈.txt") : (nm.script === "notification-script.txt" && nm.record === "personal-data-incident-record.txt" && nm.memo === "internal-memo.txt"), JSON.stringify(nm));
    const ex = run({ lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", extra: "2026-12-10" });
    check(`extra holiday (${lang}): an entered closing day moves the A2 date from 12-16 to 12-17`, ex.L.a2.cutoff.startsWith("2026-12-17"), ex.L.a2.cutoff);
    const hi = run({ lang, found: "2026-12-07T09:00", confirm: "2026-12-07T09:30", occur: "2026-09-24T10:00" });
    check(`official holidays (${lang}): 2026-09-25 and 2026-09-28 are skipped, 7th business day is 10-07`, hi.L.a2.cutoff.startsWith("2026-10-07"), hi.L.a2.cutoff);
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
if (process.env.DUMPKEYS) { require("fs").writeFileSync("/tmp/keys.json", JSON.stringify(global.__KEYS)); }
if (process.env.MUTANT) {
  if (fail) { console.log(`KILLED: ${fail} assertion(s) failed; first: ${mutFirst}`); process.exit(1); }
  console.log(`SURVIVED: all ${pass} checks passed`);
  process.exit(0);
}
process.exit(fail ? 1 : 0);
