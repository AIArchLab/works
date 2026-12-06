"use strict";
// Text is frozen from the reviewed r2 baseline, not read from the candidate page.
// Decision selection is input-derived. Deadline values are a separate contract:
// the pre-existing independent deadline oracle checks them in the main matrix.
const text = require("./memo-reference-text.json");
function expectedMemo(v, blocked, lang, deadline) {
  const pack = text[lang + "/" + v.sector], D = pack.doc;
  const ph = value => value || "〔" + D.ph + "〕";
  const fmt = date => {
    const pad = n => String(n).padStart(2,"0");
    const base = date.getUTCFullYear()+"-"+pad(date.getUTCMonth()+1)+"-"+pad(date.getUTCDate())+" "+pad(date.getUTCHours())+":"+pad(date.getUTCMinutes());
    return base + (lang === "zh" ? "（週"+"日一二三四五六"[date.getUTCDay()]+"）" : " ("+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][date.getUTCDay()]+")");
  };
  const harm = {yes:pack.harmYes,no:pack.harmNo,pending:pack.harmPending}[v.harm] || ph("");
  const aChoice = v.sector === "bank" ? v.harm : v.impact;
  const a = blocked.A ? "blocked" : aChoice === "no" ? "off" : aChoice === "pending" ? "pending" : "on";
  const phone = blocked.A ? D.m3phoneBlk : a === "off" ? D.m3phoneOff : v.harm === "no" ? (a === "pending" ? D.m3phoneNoPend : D.m3phoneNo) : a === "pending" || v.harm === "pending" ? D.m3phonePend : D.m3phoneYes;
  const b = blocked.B ? "blocked" : v.pd === "no" ? "none" : v.major ? (v.pd === "pending" ? "clarify" : "on") : "pending";
  const c = blocked.C ? "blocked" : v.pd;
  const premiseA = {blocked:D.eA_blk, off:D.eA_off, pending:D.eA_pend,on:D.eA_on}[a];
  const premiseB = {blocked:D.eB_blk, none:D.eB_na, clarify:D.eB_onClar,on:D.eB_on,pending:D.eB_off}[b];
  const premiseC = {blocked:D.eC_blk,no:D.eC_no,pending:D.eC_pend,yes:D.eC_yes}[c];
  const statusB = {blocked:D.m3bBlk,none:D.m3bNo,clarify:D.m3bClar,on:D.m3bYes,pending:D.m3bPend}[b];
  const statusC = {blocked:D.m3cBlk,no:D.m3cNo,pending:D.m3cPend,yes:D.m3cYes}[c];
  const cFollow = {blocked:D.m4dBlk,no:D.m4dNo,pending:D.m4dPend,yes:D.m4d}[c];
  const police = a === "on" ? D.ePolice : a === "pending" ? D.ePolicePend : "";
  const changed = value => Number(value).toLocaleString("en-US");
  const put = line => "   " + line;
  const statusLine = D.m3b + D.m3bline.replace("{phone}",phone).replace("{b}",statusB).replace("{c}",statusC);
  const personal = v.pd === "no" ? D.m2bNo : D.m2b.replace("{a}",v.pd === "yes" && v.nGeneral || D.r_unknown).replace("{b}",v.pd === "yes" && v.nSpecial || D.r_unknown).replace("{d}",ph(v.data));
  const L = deadline;
  // Guard the handoff from the separately checked time engine: it is not a free-text slot.
  for (const value of [L.a1.cutoff,L.a2.cutoff,L.a2.basis,L.b.cutoff,L.b.est]) if (typeof value === "string" && /[\r\n]/.test(value)) throw new Error("newline in deadline field");
  const hotline = v.sector === "bank" ? "02-89691294" : "0963-393-283";
  const followA = blocked.A ? D.m4aBlk : D.m4a.replace("{h}",hotline) + L.a1.cutoff;
  const followA2 = blocked.A ? D.m4bBlk : D.m4b + (a === "off" ? pack.lines.a2off : L.a2.cutoff + " " + D.m4bline.replace("{n}",7).replace("{h}",L.a2.basis));
  const followB = blocked.B ? D.m4cBlk : D.m4c + (v.major || v.pd === "no" ? L.b.cutoff : L.b.est) + (v.major ? (L.b.leakKnown ? D.m4cyesLeak : D.m4cyes) : v.pd === "no" ? D.m4cno : (L.b.leakKnown ? D.m4cpendLeak : D.m4cpendStand));
  const manual = !blocked.A && a !== "off" && !(v.sector === "bank" ? v.report : v.occur);
  const out = [
    D.memoTitle,"==================================================","",
    D.memoSubject.replace("{s}",v.sys).replace("{t}",v.type),"",D.memoHead,"",
    D.m1,put(D.m1line1.replace("{o}",v.org).replace("{f}",fmt(v.found)).replace("{s}",v.sys).replace("{t}",v.type).replace("{c}",blocked.A ? ph("") : fmt(v.confirm))),
    put(v.summary),put(D.m1status+v.status),"",
    D.m2,put(D.m2a.replace("{n}",changed(v.count))),put(personal),put(D.m2c+harm),put(D.m2d+D.fill),
    put(D.e_head+premiseA+premiseB+premiseC+police),put(D.m2f+D.fill),"",
    D.m3,put(D.m3a+D.fill),put(statusLine),put(D.m3c),
    put(blocked.A ? D.m3dBlk : a === "off" ? D.m3dOff : a === "pending" ? D.m3dPend : D.m3d),"",
    D.m4,put(followA),put(followA2),
    ...(manual ? [put(pack.lines.a2manualNote)] : []),
    put(followB),put(cFollow),put(D.m4e),put(D.m4f),put(D.m4g),"",
    D.propose,"",D.disc,D.refs3.replace("{v}","2026-12-05")
  ];
  return out.join("\n");
}
module.exports = {expectedMemo};
