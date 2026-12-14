// Toasts and undo, ticking tasks off, repeating tasks leave the next one, moving tasks.
"use strict";

// ---- toast (pauses while touched) ----
var toastEl = document.getElementById("toast"), toastT, undoFn = null;
// a tap that arrives just as the toast goes (aimed at 復原) is caught for a moment instead of landing on the row beneath
var toastGraceT = null;
function hideToast() {
  doneBatch = []; clearTimeout(toastT); toastEl.hidden = true; toastEl.textContent = ""; renderDock();
  var tl = document.getElementById("toastl"); tl.classList.add("grace"); clearTimeout(toastGraceT);
  toastGraceT = setTimeout(function () { tl.classList.remove("grace"); }, 400);
}
var toastMs = 6000;
function armToast() { clearTimeout(toastT); toastT = setTimeout(function () { undoFn = null; hideToast(); }, toastMs); }
function toast(msg, undo, keepBatch, label, ms) {
  if (!keepBatch) doneBatch = [];
  toastEl.innerHTML = "<span>" + esc(msg) + "</span>" + (undo ? '<button type="button" data-undo="1">' + esc(label || "復原") + "</button>" : "");
  toastEl.hidden = false; undoFn = undo || null; toastMs = ms || (undo ? 8000 : 6000); renderDock(); armToast(); // 復原 gets longer to reach
}
toastEl.addEventListener("pointerenter", function () { clearTimeout(toastT); });
toastEl.addEventListener("pointerleave", function () { if (!toastEl.contains(document.activeElement)) armToast(); });
// keyboard: the timer waits while 復原 has focus, and starts again when focus leaves (unless the pointer is still on it)
toastEl.addEventListener("focusin", function () { clearTimeout(toastT); });
toastEl.addEventListener("focusout", function (e) { if (!toastEl.contains(e.relatedTarget) && !toastEl.matches(":hover")) armToast(); });
document.getElementById("toastl").addEventListener("click", function (e) {
  var b = e.target.closest("button");
  if (b && b.dataset.undo && undoFn) { var fn = undoFn; undoFn = null; fn(); hideToast(); render(); if (state.sheet && !sheetEl.contains(document.activeElement)) sheetEl.focus(); }
});
function setDone(t, done) { t.done = done; t.missed = false; t.doneOff = done ? 0 : null; t.completedAt = done ? nowISO() : null; }
var pending = {}, doneBatch = [];
function toggleCheck(id, btn) {
  var t = byId(id), was = t.done;
  if (pending[id]) return;
  // a missed turn (沒勾) ticked in the record: it was done after all; the next one stays where it is
  if (t.missed) {
    if (btn && canAnim() && !pending[id]) {
      pending[id] = true; btn.classList.add("done", "pop"); btn.querySelector("i").innerHTML = TICK;
      setTimeout(function () { delete pending[id]; toggleCheck(id, null); }, 320); return;
    }
    t.missed = false; render(); if (state.sheet) drawSheet();
    toast("已改成做完「" + t.text + "」", function () { t.missed = true; if (state.sheet) drawSheet(); });
    return;
  }
  if (was) {
    var prev = t.doneOff, prevAt = t.completedAt, dropped = dropSpawn(t); setDone(t, false); render(); if (state.sheet) drawSheet();
    // a 過了就算了 task whose day has passed goes straight back to 沒勾 (render rolled it on)
    toast(t.missed ? "這次的日子已經過了，記成沒勾「" + t.text + "」" : "已改回還沒做「" + t.text + "」", function () {
      var cur = t.spawn && (!dropped || t.spawn !== dropped.id) ? byId(t.spawn) : null;
      if (cur && !cur.done) tasks.splice(tasks.indexOf(cur), 1);
      t.done = true; t.missed = false; t.doneOff = prev; t.completedAt = prevAt; t.spawn = null;
      if (dropped) { if (!byId(dropped.id)) tasks.push(dropped); t.spawn = dropped.id; }
      if (state.sheet) drawSheet();
    });
    return;
  }
  var rowEl = btn && !state.sheet ? btn.closest(".task") : null;
  function finish() {
    delete pending[id];
    setDone(t, true); var nx = spawnNext(t); render(); if (state.sheet) drawSheet();
    doneBatch.push(t);
    var batch = doneBatch.slice();
    // quick ticks in a row share one toast and one undo
    toast(batch.length > 1 ? "完成 " + batch.length + " 件" : "完成「" + t.text + "」" + (nx ? "，下次在" + sp(farLabel(nx.off)) : ""), function () {
      batch.forEach(function (x) { setDone(x, false); dropSpawn(x); }); doneBatch = []; if (state.sheet) drawSheet();
    }, true);
  }
  if (!rowEl || REDUCED) { finish(); return; }
  pending[id] = true;
  // the bars step forward at once; the tick is seen, then the row folds away
  tickPreview(t);
  rowEl.classList.add("done", "leaving"); btn.classList.add("done", "pop"); btn.querySelector("i").innerHTML = TICK;
  setTimeout(function () {
    rowEl.style.height = rowEl.offsetHeight + "px"; void rowEl.offsetHeight;
    rowEl.classList.add("gone"); rowEl.style.height = "0px";
    setTimeout(finish, 220);
  }, 400);
}
// a finished repeating task leaves the next one behind
function spawnNext(t) {
  var off = nextOff(t); if (off === null) return null;
  return leaveNext(t, off);
}
function leaveNext(t, off) {
  var id = repId(t.id, off), n = byId(id);
  if (!n) {
    n = { id: id, createdAt: nowISO(), completedAt: null, text: t.text, note: t.note || "", off: off, time: t.time || null, ev: t.ev, cat: t.cat, pri: t.pri, done: false, doneOff: null,
      rep: repWith(t.rep, "type", t.rep.type), spawn: null };
    tasks.push(n);
  }
  t.spawn = id; return n;
}
// 過了就算了: a turn whose day passed unticked is kept as 沒勾 in the record, and the next turn takes its place
function rollMissed() {
  tasks.slice().forEach(function (t) {
    if (t.done || !t.rep || t.rep.keep || t.off === null || t.off >= 0) return;
    var nx = nextOff(t, true); if (nx === null) return;
    leaveNext(t, nx);
    t.done = true; t.missed = true; t.doneOff = t.off; t.completedAt = dateAt(t.off).toISOString();
  });
}
// a repeating task given a day that has already passed moves on to its next turn;
// a 一直提醒 one can be kept on that day (it may still need doing). returns true when it moved
function fixPast(t) {
  if (!t.rep || t.off === null || t.off >= 0) return false;
  var po = t.off, nx = nextOff(t, true); if (nx === null) return false;
  t.off = nx;
  var msg = "這天已經過了，改到" + sp(farLabel(nx));
  if (t.rep.keep) toast(msg, function () { t.off = po; if (state.sheet) drawSheet(); }, false, "留在這次");
  else toast(msg);
  return true;
}
// undoing a finish removes the next one, as long as it has not been done itself
function dropSpawn(t) {
  var s = t.spawn ? byId(t.spawn) : null;
  t.spawn = null;
  if (!s || s.done) return null;
  tasks.splice(tasks.indexOf(s), 1);
  return s;
}
function moveTasks(list, off) {
  var prev = list.map(function (t) { return [t, t.off]; });
  list.forEach(function (t) { t.off = off; }); render();
  toast((list.length > 1 ? list.length + " 件" : "") + "已改到" + dayLabel(off), function () { prev.forEach(function (p) { p[0].off = p[1]; }); });
}
