// Page-level click/change handlers and the overnight date roll-over.
"use strict";

// ---- page events ----
document.getElementById("app").addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
  if (d.search) { state.searching ? closeSearch() : openSearch(); return; }
  if (d.sclose) { closeSearch(); return; }
  if (d.hintsign) { signIn(); return; }
  if (d.hintx) { try { localStorage.setItem(HINT_KEY, String(Date.now() + 14 * DAY)); } catch (err) { /* ignore */ } document.getElementById("acctHint").hidden = true; return; }
  if (d.menu) { openSheet({ type: "menu" }); return; }
  if (d.view) { state.view = d.view; state.pinned = {}; if (d.openr) { state.openRange = d.openr; window.scrollTo(0, 0); } render(); return; }
  if (d.range) {
    if (state.openRange === d.range) { animClose(b, function () { if (state.openRange === d.range) { state.openRange = null; render(); } }); return; }
    state.openRange = d.range; render({ noFlip: true });
    var rh = document.querySelector('#main [data-range="' + d.range + '"]'); animOpen(rh); revealFold(rh); return;
  }
  if (d.todayall) { state.todayAll = !state.todayAll; render(); return; }
  if (d.lateall) { state.lateAll = !state.lateAll; render(); return; }
  if (d.latex) { state.latePick = false; render(); return; }
  if (d.allmove) { moveTasks(tasks.filter(function (t) { return !t.done && isLate(t); }), 0); return; }
  if (d.donetoday) { state.showDoneToday = !state.showDoneToday; render(); return; }
  if (d.history) {
    // 「沒勾到」 opens the record with the days that have a missed turn already expanded
    if (d.hmiss) tasks.forEach(function (t) { if (t.done && t.missed && inRecent(t)) state.histOpen[t.doneOff] = true; });
    // from an event's 「1 / 3 做完」 the record opens filtered to that event
    openSheet({ type: "history", hev: d.hev }); return;
  }
  if (d.evall) { state.openEv[d.evall] = !state.openEv[d.evall]; render(); return; }
  if (d.evadd !== undefined) { startComposeIn(d.evadd || null); return; }
  if (d.check) { toggleCheck(d.check, b); return; }
  if (d.open) { openSheet({ type: "task", id: d.open }); return; }
});
document.getElementById("app").addEventListener("change", function (e) {
  var id = e.target.id, v = e.target.value;
  if (e.target.dataset.resched) {
    var rt = byId(e.target.dataset.resched);
    if (v === "pick") {
      openSheet({ type: "task", id: rt.id }); state.pickDate = true; drawSheet();
      var ep = document.getElementById("ePick"); if (ep) { ep.focus(); try { ep.showPicker(); } catch (err) { /* tap the field instead */ } }
      return;
    }
    if (v === "skip") {
      var po = rt.off, nx = nextOff(rt, true);
      if (nx === null) return;
      rt.off = nx; render();
      toast("已跳過這次，下次在" + sp(farLabel(nx)), function () { rt.off = po; });
      return;
    }
    if (v !== "") moveTasks([rt], +v);
    return;
  }
  var lateNow = function () { return tasks.filter(function (t) { return !t.done && isLate(t); }); };
  if (id === "lateTo" && v) {
    if (v === "pick") { state.latePick = true; render(); var p = document.getElementById("latePick"); if (p) { p.focus(); try { p.showPicker(); } catch (err) { /* tap the field instead */ } } return; }
    moveTasks(lateNow(), +v); return;
  }
  if (id === "latePick" && v) { state.latePick = false; moveTasks(lateNow(), isoToOff(v)); }
});

sheetEl.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return; var d = b.dataset, s = state.sheet;
  if (d.close) { closeSheet(); return; }
  if (d.check) { toggleCheck(d.check); return; }
  if (d.histall) { state.histAll = !state.histAll; drawSheet(); return; }
  if (d.hday !== undefined) {
    var k = +d.hday, cur = state.histOpen[k] !== undefined ? state.histOpen[k] : k === 0;
    // the sheet may have closed or been redrawn (a filter change) while it folded: then leave it be
    if (cur) { var s0 = state.sheet; animClose(b, function () { if (state.sheet !== s0 || !b.isConnected) return; state.histOpen[k] = false; drawSheet(); }); return; }
    state.histOpen[k] = true; drawSheet(); animOpen(sheetEl.querySelector('[data-hday="' + k + '"]')); return;
  }
  if (s.type === "task") {
    var t = byId(s.id);
    if (d.epri) { t.pri = d.epri; drawSheet(); return; }
    if (d.erepday !== undefined && t.rep && t.rep.type === "weekly") {
      var n = +d.erepday, ds = t.rep.days.slice(), at = ds.indexOf(n);
      if (at >= 0) { if (ds.length > 1) ds.splice(at, 1); } else ds.push(n);
      t.rep = carryRep({ type: "weekly", days: ds.sort(function (a, b) { return a - b; }) }, t.rep); drawSheet(); return;
    }
    if (d.dateonce || d.dateall) {
      var to = state.dateAsk; state.dateAsk = null;
      if (d.dateall) t.rep = repMovedTo(t, to);
      t.off = to; fixPast(t); drawSheet(); focusDateChip(); return;
    }
    if (d.dateno) { state.dateAsk = null; drawSheet(); focusDateChip(); return; }
    if (d.edate !== undefined) {
      if (d.edate === "pick") { state.pickDate = true; drawSheet(); var pk = document.getElementById("ePick"); if (pk) { pk.focus(); try { pk.showPicker(); } catch (err) { /* tap the field instead */ } } return; }
      setSheetDate(t, d.edate === "null" ? null : +d.edate); return;
    }
    if (d.emore) { state.repMore = true; drawSheet(); var kb = sheetEl.querySelector("[data-ekeep]"); if (kb) kb.focus(); return; }
    if (d.ekeep !== undefined && t.rep) { t.rep = repWith(t.rep, "keep", d.ekeep === "1"); drawSheet(); return; }
    if (d.delno) { state.delAsk = null; drawSheet(); return; }
    if (d.delone) {
      var po = t.off, nx = nextOff(t, true); t.off = nx; state.delAsk = null; closeSheet();
      toast("已跳過這次，下次在" + sp(farLabel(nx)), function () { t.off = po; }); return;
    }
    if (d.enewok) { addNewSheet(); return; }
    if (d.enewx) { state.newKind = null; drawSheet(); return; }
    if (d.etimex) { t.time = null; drawSheet(); return; }
    if (d.cancel) { var p = state.snap; t.text = p.text; t.note = p.note; t.time = p.time; t.off = p.off; t.ev = p.ev; t.cat = p.cat; t.pri = p.pri; t.rep = p.rep; closeSheet(); return; }
    if (d.del && t.rep && state.delAsk !== t.id) { state.delAsk = t.id; drawSheet(); return; }
    if (d.del) {
      state.delAsk = null;
      var idx = tasks.indexOf(t), removed = t; tasks.splice(idx, 1); closeSheet();
      toast("已刪除「" + removed.text + "」", function () { tasks.splice(idx, 0, removed); }); return;
    }
  } else if (s.type === "menu") {
    if (d.mi === "signin") { signIn(); return; }
    if (d.mi === "signout") { todoAuth.signOut().then(function () { location.reload(); }); return; }
    if (d.mi === "export") { exportBackup(); return; }
    if (d.mi === "manage") { state.sheet = { type: "manage" }; state.confirmDel = null; drawSheet(); sheetEl.scrollTop = 0; sheetEl.focus(); return; }
  } else if (s.type === "manage") {
    if (d.mask) { state.confirmDel = d.mask; drawSheet(); return; }
    if (d.mcancel) { state.confirmDel = null; drawSheet(); return; }
    if (d.mdel) {
      var parts = d.mdel.split("-"), gk = parts[0], gid = parts[1], gobj = gById(gk, gid), gidx = groupList(gk).indexOf(gobj);
      var linked = tasks.filter(function (x) { return x[gk] === gid; });
      removeGroup(gk, gid); state.confirmDel = null; drawSheet();
      toast(gk === "ev" ? "已刪除事件，裡面的事都還在" : "已刪除分類，這些事改成不分類", function () {
        var arr = groupList(gk); arr.splice(Math.min(gidx, arr.length), 0, gobj);
        linked.forEach(function (x) { x[gk] = gid; }); if (state.sheet) drawSheet();
      });
      return;
    }
    if (d.madd) {
      var g = { id: newId(), name: "", createdAt: nowISO() }; groupList(d.madd).push(g); drawSheet();
      var inp = sheetEl.querySelector('[data-mname="' + d.madd + "-" + g.id + '"]'); if (inp) inp.focus(); return;
    }
  }
});
function focusDateChip() { var f = sheetEl.querySelector('[data-edate][aria-pressed="true"]') || sheetEl.querySelector("[data-edate]"); if (f) f.focus(); }
// a new day picked in the edit sheet. for a repeating task whose rule the day does not fit
// (每月 10 號 -> 12 號), ask first: 只改這次 or 以後都改
function setSheetDate(t, off) {
  state.pickDate = false;
  if (off !== null && t.rep && t.off !== null && off !== t.off && !fitsRep(t.rep, off)) {
    // a late one being pushed on means "just this time" nearly always: do that, keep the rule change one tap away
    if (t.off < 0) {
      var nr = repMovedTo(t, off); state.dateAsk = null; t.off = off;
      if (!fixPast(t)) toast("只改了這次，規則還是" + ruleText(t.rep), function () { t.rep = nr; if (state.sheet) drawSheet(); }, false, "以後都改");
      drawSheet(); return;
    }
    state.dateAsk = off; drawSheet();
    var first = sheetEl.querySelector("[data-dateonce]"); if (first) first.focus(); // the question gets the focus, so it is read out
    return;
  }
  state.dateAsk = null;
  t.off = off; if (off === null) { t.time = null; t.rep = null; } // no date -> no repeat
  fixPast(t); drawSheet();
}
sheetEl.addEventListener("input", function (e) {
  var s = state.sheet; if (!s) return;
  if (e.target.id === "editText") { var t = byId(s.id); if (t) t.text = e.target.value; }
  if (e.target.id === "editNote") { var tn = byId(s.id); if (tn) tn.note = e.target.value; fitNote(e.target); }
  if (e.target.id === "hq") { state.hq = e.target.value.trim(); document.getElementById("histList").innerHTML = histListHTML(); }
  if (e.target.dataset.mname) { var p = e.target.dataset.mname.split("-"), g = gById(p[0], p[1]); if (g) g.name = e.target.value; }
});
sheetEl.addEventListener("change", function (e) {
  var s = state.sheet;
  if (s && (e.target.id === "hev" || e.target.id === "hcat")) { state[e.target.id] = e.target.value; drawSheet(); return; }
  if (!s || s.type !== "task") return;
  var t = byId(s.id), id = e.target.id, v = e.target.value;

  if (id === "eRep") {
    var old = t.rep; t.rep = makeRep(v, t.off);
    // 提早看到 carries over; 沒做的話 carries over within the same kind, otherwise 每月 starts as 一直提醒 (bills)
    // a one-off thing's 提早看到 moves into the rule when it starts repeating, and back out when it stops
    var oldLead = old ? old.lead || 0 : t.lead || 0;
    if (t.rep) { if (oldLead) t.rep.lead = oldLead; if (old && old.type === v ? old.keep : v === "monthly") t.rep.keep = true; t.lead = 0; }
    else t.lead = oldLead;
    fixPast(t); drawSheet(); return;
  }
  if (id === "eLead") { if (t.rep) t.rep = repWith(t.rep, "lead", +v); else t.lead = +v; drawSheet(); return; }
  if (id === "eTime") { t.time = v || null; return; }
  if (id === "ePick" && v) { setSheetDate(t, isoToOff(v)); return; }
  if (id === "eEv" || id === "eCat") {
    var kind = id === "eEv" ? "ev" : "cat";
    if (v === "__new") { state.newKind = kind; drawSheet(); document.getElementById("eNew").focus(); return; }
    t[kind] = v || null; drawSheet();
  }
});
sheetEl.addEventListener("keydown", function (e) {
  if (e.key === "Enter" && e.target.id === "eNew") { e.preventDefault(); addNewSheet(); }
  if (e.key === "Enter" && e.target.dataset.mname) { e.preventDefault(); e.target.blur(); }
  trapTab(e);
});
// Tab stays in the sheet, plus the toast (it sits outside the sheet but 復原 must be reachable)
function trapTab(e) {
  if (e.key !== "Tab" || !state.sheet) return;
  var f = sheetEl.querySelectorAll("button, input, select"), tb = toastEl.hidden ? [] : toastEl.querySelectorAll("button");
  if (!f.length) return;
  var first = f[0], last = f[f.length - 1], tFirst = tb[0], tLast = tb[tb.length - 1], at = document.activeElement, to = null;
  if (e.shiftKey) {
    if (at === first || at === sheetEl) to = tLast || last;
    else if (at === tFirst) to = last;
  } else if (at === last) to = tFirst || first;
  else if (at === tLast) to = first;
  if (to) { e.preventDefault(); to.focus(); }
}
toastEl.addEventListener("keydown", trapTab);
// while a sheet drops away the scrim still catches taps (so a quick second tap does not open the row under it), and does nothing
scrimEl.addEventListener("click", function () { if (state.sheet) closeSheet(true); });
document.addEventListener("keydown", function (e) {
  if (e.key !== "Escape") return;
  if (state.sheet) { closeSheet(true); return; }
  if (state.searching) { closeSearch(); return; }
  if (compose.open && !inputEl.value.trim()) { inputEl.blur(); foldDock(); }
});

// a page left open overnight moves "today" forward when it comes back
document.addEventListener("visibilitychange", function () {
  if (document.hidden) return;
  var now = new Date(); now.setHours(12, 0, 0, 0);
  var delta = Math.round((now.getTime() - T0.getTime()) / DAY);
  if (!delta) return;
  tasks.forEach(function (t) { if (t.off !== null) t.off -= delta; if (t.done && t.doneOff != null) t.doneOff -= delta; });
  T0 = now; NEXT_MON = ((8 - T0.getDay()) % 7) || 7; SAT = (6 - T0.getDay() + 7) % 7;
  state.doneCnt = null; state.barPct = {}; // a new day's first draw is not a step forward
  render();
});
