// The add box at the bottom: date / group / importance / note panels.
"use strict";

// ---- bottom dock: input on top; while adding, a second row of labelled settings + 加入 ----
var dockEl = document.getElementById("dock"), panelEl = document.getElementById("dpanel"), inputEl = document.getElementById("newText");
var iconsEl = document.getElementById("cIcons"), csumEl = document.getElementById("csum"), toolsEl = document.getElementById("dtools");
function composeDirty() { return compose.off !== 0 || compose.time !== null || compose.ev !== null || compose.cat !== null || compose.pri !== "mid" || compose.rep !== null || !!compose.lead; }
function resetCompose() { compose.rep = null; compose.days = null; compose.keep = false; compose.lead = 0; compose.more = false; compose.panel = ""; compose.off = 0; compose.time = null; compose.ev = null; compose.cat = null; compose.pri = "mid"; compose.newKind = null; compose.pickDate = false; compose.note = ""; compose.whenMore = false; compose.fromEv = null; }
function openDock() { if (!compose.open) { compose.open = true; renderDock(); } }
// folding puts the settings back to default; if anything was changed, say so and offer to bring it back
function foldDock() {
  if (!compose.open || inputEl.value.trim() || compose.note.trim()) return; // never throw away words
  var was = composeDirty() ? { time: compose.time, off: compose.off, ev: compose.ev, cat: compose.cat, pri: compose.pri, rep: compose.rep, days: compose.days, keep: compose.keep, lead: compose.lead } : null;
  compose.open = false; resetCompose(); renderDock();
  if (Object.keys(state.pinned).length) { state.pinned = {}; render(); } // done adding: folded lists fold again
  if (was) toast("剛才選的設定已改回預設", function () {
    compose.off = was.off; compose.time = was.time; compose.ev = was.ev; compose.cat = was.cat; compose.pri = was.pri; compose.rep = was.rep; compose.days = was.days; compose.keep = was.keep; compose.lead = was.lead; compose.open = true;
    setTimeout(function () { inputEl.focus(); }, 0);
  });
}
function wdOf(off) { return dateAt(off === null ? 0 : off).getDay(); }
function repShort(t) { return REP_TYPES.filter(function (p) { return p[0] === t; })[0][1]; }
// the rule the add box would save, so its 重複 select reads 「每月 16 號」 like the edit sheet does
function composeRep(c) {
  if (!c.rep) return null;
  var r = c.off !== null ? makeRep(c.rep, c.off) : { type: c.rep };
  if (r.type === "weekly" && c.days) r.days = c.days;
  return r;
}
function repName(c) {
  if (!c.rep) return "";
  if (c.rep === "weekly") return repLabel({ type: "weekly", days: c.days || [wdOf(c.off)] });
  // 每月 16 號 / 每年 3/5: the day the rule will keep, from the chosen date (a passed day moves on to its next turn)
  if ((c.rep === "monthly" || c.rep === "yearly") && c.off !== null) return ruleText(makeRep(c.rep, c.off));
  return REP_TYPES.filter(function (p) { return p[0] === c.rep; })[0][1];
}
// quick date choices; a date picked from the calendar shows up as one more chip
function whenChips(off, attr) {
  attr = attr || "cd";
  var base = presets().map(function (p) { return [p[0], p[1].split(" ")[0]]; });
  if (off !== null && !base.some(function (b) { return b[0] === off; })) base.push([off, farLabel(off) + (off < 0 ? "（已過）" : "")]);
  return base.map(function (b) { return '<button type="button" class="chip" data-' + attr + '="' + b[0] + '" aria-pressed="' + (b[0] === off) + '">' + esc(b[1]) + "</button>"; }).join("") +
    '<button type="button" class="chip" data-' + attr + '="pick" aria-pressed="false">其他日期…</button>' +
    '<button type="button" class="chip" data-' + attr + '="null" aria-pressed="' + (off === null) + '">不設日期</button>';
}
function newDockRow(kind) {
  return '<div class="newrow"><input id="cNew" placeholder="例如：' + (kind === "ev" ? "小明的婚禮" : "運動") + '" aria-label="新' + word(kind) + '的名字"><button type="button" class="go" data-cnewok="1">建立</button><button type="button" data-cnewx="1">取消</button></div>';
}
function renderDock(hold) {
  var c = compose;
  toolsEl.hidden = !c.open;
  var priName = c.pri === "high" ? "重要" : c.pri === "low" ? "不急" : "一般";
  var whenOn = c.off !== 0 || !!c.time || !!c.rep;
  var whenTxt = c.rep ? repShort(c.rep) : c.time ? c.time : c.off === null ? "無日期" : c.off !== 0 ? dayLabel(c.off).split(" ")[0] : "日期";
  var grpOn = c.ev !== null || c.cat !== null, iconFocus = focusSel(iconsEl);
  // four buttons on the second row: 日期, 歸類 and 重要性 open a panel, 備註 opens the note box
  iconsEl.innerHTML =
    '<button type="button" class="ib' + (whenOn ? " on" : "") + '" data-cpanel="when" aria-expanded="' + (c.panel === "when") + '" aria-label="日期、時間、重複：' + esc(whenTxt) + '">' +
      ICAL.replace(' class="lead"', "") + '<small aria-hidden="true">' + esc(whenTxt) + "</small></button>" +
    '<button type="button" class="ib' + (grpOn ? " on" : "") + '" data-cpanel="group" aria-expanded="' + (c.panel === "group") + '" aria-label="事件與分類：' + esc([gName("ev", c.ev), gName("cat", c.cat)].filter(Boolean).join("、") || "沒有選") + '">' +
      IFOLDER.replace(' class="lead"', "") + '<small aria-hidden="true">歸類</small></button>' +
    '<button type="button" class="ib' + (c.pri === "high" ? " imp" : c.pri === "low" ? " on" : "") + '" data-cpanel="pri" aria-expanded="' + (c.panel === "pri") + '" aria-label="重要性：' + priName + '">' + IBANG + '<small aria-hidden="true">' + (c.pri === "mid" ? "重要性" : priName) + "</small></button>" +
    '<button type="button" class="ib' + (c.note.trim() ? " on" : "") + '" data-cpanel="note" aria-expanded="' + (c.panel === "note") + '" aria-label="備註' + (c.note.trim() ? "（已寫）" : "") + '">' + INOTE + '<small aria-hidden="true">備註</small></button>';
  refocus(iconsEl, iconFocus);
  var parts = [];
  if (whenOn) parts.push((c.off === null ? "不設日期" : farLabel(c.off) + (c.time ? " " + c.time : "")) + (c.rep ? " · " + repName(c) + (c.keep ? " · 一直提醒" : "") + (c.lead ? " · 提早看到" : "") : c.lead ? " · 提早看到" : ""));
  if (c.ev !== null) parts.push(gName("ev", c.ev));
  if (c.cat !== null) parts.push(gName("cat", c.cat));
  if (c.pri !== "mid") parts.push(priName);
  if (c.note.trim()) parts.push("有備註");
  csumEl.hidden = !parts.length;
  csumEl.innerHTML = parts.length ? "<span>" + esc(parts.join(" · ")) + '</span><button type="button" data-creset="1" aria-label="改回預設">' + XS + "</button>" : "";
  var p = "", pk = c.panel, OK = '<button type="button" class="ok" data-cpclose="1">好了</button>';
  if (pk === "when") {
    p = '<div class="field"><span class="fl">哪天</span><div class="fc"><div class="chips" role="group" aria-label="哪天要做">' + whenChips(c.off) + "</div>" +
      (c.pickDate ? '<input type="date" class="datein" id="cPick" aria-label="選日期" value="' + offToISO(c.off === null ? 0 : c.off) + '">' : "") + "</div></div>";
    // most adds need only a day: 時間 and 重複 wait behind one row until asked for (or already set)
    if (c.off !== null && !c.whenMore && !c.time && !c.rep && !c.lead) {
      p += '<button type="button" class="moreset" data-cwhenmore="1" aria-expanded="false">設時間、重複、提早看到<small>不用就不必管</small>' + CHEV + "</button>" +
        (c.off < 0 ? '<p class="lab">這天已經過了，加入時會改成今天。</p>' : "");
    } else if (c.off !== null) {
      var ds = c.days || [wdOf(c.off)];
      p += '<div class="field"><span class="fl">時間</span><div class="fc"><div class="timerow"><input type="time" class="datein" id="cTime" step="300" aria-label="幾點" value="' + (c.time || "") + '">' +
        (c.time ? '<button type="button" data-ctimex="1">不設時間</button>' : "") + "</div></div></div>" +
        '<div class="field"><span class="fl">重複</span><div class="fc">' + sel("cRep", "重複", repOptions(composeRep(c)), !!c.rep, IREP) +
        (c.rep === "weekly" ? '<span class="pri3 days" role="group" aria-label="星期幾要做">' + WD1.map(function (n, i) {
          return '<button type="button" data-cday="' + i + '" aria-pressed="' + (ds.indexOf(i) >= 0) + '" aria-label="週' + n + '">' + n + "</button>";
        }).join("") + "</span>" : "") + "</div></div>" +
        // on a phone the panel is short of room: the two extra repeat settings sit behind 更多設定, with their current values shown
        // a one-off thing has only 提早看到, shown straight away; a repeating one folds it in with 沒做的話
        (!c.rep ? leadField(c.lead || 0, "c") : c.more ? repMoreHTML(!!c.keep, c.lead || 0, "c") : repFold(!!c.keep, c.lead || 0, "c")) +
        (c.off < 0 ? '<p class="lab">' + (c.rep ? "這天已經過了，加入時會改到下一次。" : "這天已經過了，加入時會改成今天。") + "</p>" : "");
    } else p += '<p class="lab">選了日期，才能設時間和重複。</p>';
    p += OK;
  } else if (pk === "group") {
    p = '<div class="field"><span class="fl">事件</span><div class="fc">' + sel("cEv", "事件", groupOptions("ev", c.ev, "沒有事件", true), c.ev !== null, IFOLDER) + (c.newKind === "ev" ? newDockRow("ev") : "") + "</div></div>" +
      '<div class="field"><span class="fl">分類</span><div class="fc">' + sel("cCat", "分類", groupOptions("cat", c.cat, "不分類", true), c.cat !== null, ITAG) + (c.newKind === "cat" ? newDockRow("cat") : "") + "</div></div>" + OK;
  } else if (pk === "pri") {
    // the same three-way control as the edit sheet; one tap picks and closes (it is a single choice)
    p = '<span class="pri3" role="group" aria-label="重要性">' + priButtons(c.pri, "cpri") + "</span>";
  } else if (pk === "note") {
    p = '<p class="lab">備註（按加入時一起存）</p><textarea class="notein" id="cNote" rows="3" placeholder="例如：地址、電話、要帶的東西" aria-label="備註">' + esc(c.note) + "</textarea>";
  }
  // the note box is always kept between redraws so typing is never interrupted; the time wheel is kept while it is being turned (hold)
  var keep = panelEl.dataset.k === pk && (pk === "note" || (hold && pk));
  if (!keep) { var pf = focusSel(panelEl); panelEl.innerHTML = p; panelEl.dataset.k = pk; refocus(panelEl, pf); }
  panelEl.hidden = !p;
  document.body.style.paddingBottom = (dockEl.offsetHeight + 24) + "px";
  var tl = document.getElementById("toastl");
  tl.classList.toggle("top", !!state.sheet);
  if (!state.sheet) tl.style.bottom = (dockEl.hidden ? 16 : dockEl.offsetHeight + 12) + "px";
}
function addNewDock() {
  var input = document.getElementById("cNew"), v = input ? input.value.trim() : "";
  if (v) compose[compose.newKind] = makeGroup(compose.newKind, v).id;
  compose.newKind = null; render();
}
// touching anything in the dock counts as adding
dockEl.addEventListener("focusin", openDock);
dockEl.addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
dockEl.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return; var d = b.dataset, c = compose;
  if (d.undo && undoFn) { var fn = undoFn; undoFn = null; fn(); hideToast(); render(); return; }
  if (d.creset) { var fe = c.fromEv; resetCompose(); if (fe && gById("ev", fe)) { c.ev = fe; c.fromEv = fe; } renderDock(); inputEl.focus(); return; }
  if (d.cpanel) {
    c.panel = c.panel === d.cpanel ? "" : d.cpanel; c.pickDate = false; c.newKind = null; renderDock();
    if (c.panel === "note") document.getElementById("cNote").focus();
    return;
  }
  if (d.cpclose) { c.panel = ""; c.pickDate = false; c.newKind = null; renderDock(); inputEl.focus(); return; }
  if (d.cpri !== undefined) { c.pri = d.cpri; c.panel = ""; renderDock(); inputEl.focus(); return; }
  if (d.cd !== undefined) {
    if (d.cd === "pick") {
      c.pickDate = true; renderDock();
      var pi = document.getElementById("cPick"); if (pi) { pi.focus(); try { pi.showPicker(); } catch (err) { /* tap the field instead */ } }
      return;
    }
    c.off = d.cd === "null" ? null : +d.cd; c.days = null; c.pickDate = false;
    if (c.off === null) { c.time = null; c.rep = null; }
    renderDock(); return;
  }
  if (d.cday !== undefined) {
    var n = +d.cday, ds = (c.days || [wdOf(c.off)]).slice(), at = ds.indexOf(n);
    if (at >= 0) { if (ds.length > 1) ds.splice(at, 1); } else ds.push(n);
    c.days = ds.sort(function (x, y) { return x - y; }); renderDock(); return;
  }
  if (d.cwhenmore) { c.whenMore = true; renderDock(); var ct = document.getElementById("cTime"); if (ct && !TOUCH) ct.focus(); return; }
  if (d.cmore) { c.more = true; renderDock(); var kb = panelEl.querySelector("[data-ckeep]"); if (kb) kb.focus(); return; }
  if (d.ckeep !== undefined) { c.keep = d.ckeep === "1"; renderDock(); return; }
  if (d.ctimex) { c.time = null; renderDock(); return; }
  if (d.cnewok) { addNewDock(); return; }
  if (d.cnewx) { c.newKind = null; renderDock(); return; }
});
dockEl.addEventListener("change", function (e) {
  var id = e.target.id, v = e.target.value, c = compose;
  // a day that has passed is kept for now (a birthday is often picked as this year's date); 加入 sorts it out
  if (id === "cPick" && v) { c.off = isoToOff(v); c.days = null; c.pickDate = false; renderDock(); return; }
  if (id === "cLead") { c.lead = +v; renderDock(); return; }
  if (id === "cTime") { c.time = v || null; renderDock(true); return; }
  if (id === "cRep") { c.rep = v || null; c.days = null; c.keep = v === "monthly"; renderDock(); return; } // 每月 is mostly bills: 一直提醒
  if (id === "cPri") { c.pri = v; renderDock(); inputEl.focus(); return; }
  if (id === "cEv" || id === "cCat") {
    var kind = id === "cEv" ? "ev" : "cat";
    if (v === "__new") { c.newKind = kind; renderDock(); document.getElementById("cNew").focus(); return; }
    c[kind] = v || null; renderDock();
  }
});
function commitDockTime(el) {
  var v = el.value || null;
  compose.time = v; if (v && compose.off === null) compose.off = 0;
}
// a wheel that was just removed by a redraw (e.g. right after 加入) must not write its old value back
dockEl.addEventListener("focusout", function (e) { if (e.target.id === "cTime" && e.target.isConnected && !timeLock) { commitDockTime(e.target); renderDock(); } });
var timeLock = false;
dockEl.addEventListener("input", function (e) {
  if (e.target.id !== "cNote") return;
  compose.note = e.target.value; fitNote(e.target);
  var nb = iconsEl.querySelector("[data-cpanel=\"note\"]"); if (nb) nb.classList.toggle("on", !!compose.note.trim());
});
dockEl.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "cNew") { e.preventDefault(); addNewDock(); } });
document.getElementById("addForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var ct = document.getElementById("cTime"); if (ct && document.activeElement === ct) commitDockTime(ct);
  var v = inputEl.value.trim();
  if (!v) { toast("先寫下要做的事，再按加入"); inputEl.focus(); return; }
  var c = compose, rp = makeRep(c.rep, c.off);
  if (rp && rp.type === "weekly" && c.days) rp.days = c.days;
  if (rp && c.keep) rp.keep = true;
  if (rp && c.lead) rp.lead = c.lead;
  var lead = !rp && c.off !== null ? c.lead || 0 : 0; // a one-off thing keeps 提早看到 on itself
  var off = c.off !== null && c.off < 0 && !rp ? 0 : c.off; // a passed day: not repeating -> today; repeating -> its next turn (below)
  var t = { id: newId(), createdAt: nowISO(), completedAt: null, text: v, off: off, ev: gById("ev", c.ev) ? c.ev : null, cat: gById("cat", c.cat) ? c.cat : null, pri: c.pri, note: c.note.trim(), time: off === null ? null : c.time, done: false, rep: rp, spawn: null, lead: lead };
  tasks.push(t);
  if (c.off !== null && c.off < 0) c.off = 0;
  // every add starts clean, so a 重要 or a group picked for one task never rides along to the next.
  // the one exception: adding from an event's ＋ keeps that event until the dock folds
  var fromEv = c.fromEv;
  inputEl.value = ""; resetCompose(); if (fromEv && gById("ev", fromEv)) { c.ev = fromEv; c.fromEv = fromEv; } timeLock = true;
  state.pinned[t.id] = true;
  var moved = fixPast(t); render({ added: t.id }); timeLock = false;
  // added by mistake: 復原 takes it back out
  if (!moved) toast("加到「" + (inSoonBand(t) ? "快到了" : rangeName(rangeOf(t))) + "」了" + (t.ev !== null ? " · " + gName("ev", t.ev) : ""), function () { var i = tasks.indexOf(t); if (i >= 0) tasks.splice(i, 1); });
});
// a tap elsewhere folds the dock; a scroll or drag does not (it only counts when the finger barely moved)
var tapStart = null;
function outsideDock(t) { return !dockEl.contains(t) && !document.getElementById("toastl").contains(t) && !state.sheet; }
document.addEventListener("pointerdown", function (e) { tapStart = compose.open && outsideDock(e.target) ? { x: e.clientX, y: e.clientY } : null; }, true);
document.addEventListener("pointercancel", function () { tapStart = null; }, true);
document.addEventListener("pointerup", function (e) {
  var s = tapStart; tapStart = null;
  if (!s || !outsideDock(e.target) || Math.abs(e.clientX - s.x) > 10 || Math.abs(e.clientY - s.y) > 10) return;
  foldDock();
}, true);
if (window.ResizeObserver) new ResizeObserver(function () { document.body.style.paddingBottom = (dockEl.offsetHeight + 24) + "px"; }).observe(dockEl);
// keep the dock above the on-screen keyboard
if (window.visualViewport) {
  var vv = window.visualViewport, lift = function () {
    var off = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    dockEl.style.transform = off > 1 ? "translateY(" + (-off) + "px)" : "";
    document.getElementById("toastl").style.transform = state.sheet ? "" : dockEl.style.transform;
  };
  vv.addEventListener("resize", lift); vv.addEventListener("scroll", lift);
}
function startComposeIn(evId) { compose.open = true; compose.ev = evId; compose.fromEv = evId; compose.off = 0; renderDock(); inputEl.focus(); }
