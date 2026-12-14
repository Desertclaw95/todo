// Edit, menu, manage and history sheets.
"use strict";

// ---- sheets ----
var sheetEl = document.getElementById("sheet"), scrimEl = document.getElementById("scrim");
var SHEET_LABEL = { task: "修改這件事", menu: "選單", manage: "整理事件與分類", history: "做完的紀錄" };
// closing: the sheet drops away first and is hidden after; opening again meanwhile cancels that
var sheetHideT = null;
function clearClosing() { clearTimeout(sheetHideT); sheetEl.inert = false; sheetEl.classList.remove("closing"); scrimEl.classList.remove("closing"); }
function hideSheetEls() {
  clearTimeout(sheetHideT);
  function hide() { clearClosing(); sheetEl.hidden = true; scrimEl.hidden = true; }
  if (REDUCED) { hide(); return; }
  // gone at once for focus and screen readers; only the picture lingers while it slides down
  sheetEl.inert = true; sheetEl.classList.add("closing"); scrimEl.classList.add("closing");
  sheetHideT = setTimeout(hide, 200);
}
function openSheet(s) {
  clearClosing();
  state.opener = document.activeElement;
  state.sheet = s; state.confirmDel = null; state.newKind = null; state.pickDate = false;
  if (s.type === "history") { state.hq = ""; state.hev = s.hev || ""; state.hcat = ""; } // s.hev: open it already filtered to one event
  if (s.type === "task") { var t = byId(s.id); state.snap = { text: t.text, note: t.note || "", time: t.time || null, off: t.off, ev: t.ev, cat: t.cat, pri: t.pri, rep: t.rep || null }; state.delAsk = null; state.dateAsk = null; state.repMore = false; }
  drawSheet();
  document.documentElement.classList.add("locked");
  sheetEl.hidden = false; scrimEl.hidden = false; sheetEl.querySelectorAll(".notein").forEach(fitNote); sheetEl.scrollTop = 0; sheetEl.focus(); // a hidden box measures 0 tall, so size it once shown
}
// sayKept: closed by tapping outside or Esc. Edits are kept (they save as they are made), so say so when there were any
function closeSheet(sayKept) {
  var s = state.sheet, kept = null;
  if (s && s.type === "task") {
    var t = byId(s.id); if (t && !t.text.trim()) t.text = state.snap.text;
    var p = state.snap;
    if (sayKept === true && t && p && (t.text !== p.text || (t.note || "") !== p.note || (t.time || null) !== p.time || t.off !== p.off || t.ev !== p.ev || t.cat !== p.cat || t.pri !== p.pri || JSON.stringify(t.rep || null) !== JSON.stringify(p.rep))) kept = t;
  }
  if (s && s.type === "manage") ["ev", "cat"].forEach(function (k) { groupList(k).filter(function (g) { return !g.name.trim(); }).forEach(function (g) { removeGroup(k, g.id); }); });
  state.sheet = null; state.snap = null; hideSheetEls();
  document.documentElement.classList.remove("locked"); render();
  var o = state.opener; state.opener = null;
  if (o && document.body.contains(o)) o.focus();
  // a tap outside may have been a slip: 復原 puts the task back the way it was when the sheet opened
  if (kept) toast("改好的已經存了「" + kept.text + "」", function () {
    kept.text = p.text; kept.note = p.note; kept.time = p.time; kept.off = p.off; kept.ev = p.ev; kept.cat = p.cat; kept.pri = p.pri; kept.rep = p.rep;
  });
}
function removeGroup(kind, id) {
  tasks.forEach(function (t) { if (t[kind] === id) t[kind] = null; });
  if (kind === "ev") events = events.filter(function (x) { return x.id !== id; });
  else cats = cats.filter(function (x) { return x.id !== id; });
  if (compose[kind] === id) compose[kind] = null;
}
function taskSheet(t) {
  return '<input class="ttl" id="editText" value="' + esc(t.text) + '" aria-label="內容">' +
    '<textarea class="notein" id="editNote" rows="3" placeholder="備註（可以不寫）" aria-label="備註">' + esc(t.note || "") + "</textarea>" +
    '<div class="field"><span class="fl">哪天要做</span><div class="fc">' + '<div class="chips" role="group" aria-label="哪天要做">' + whenChips(t.off, "edate") + "</div>" +
      (t.off !== null ? '<div class="timerow"><input type="time" class="datein" id="eTime" step="300" aria-label="幾點" value="' + (t.time || "") + '">' +
        (t.time ? '<button type="button" data-etimex="1">不設時間</button>' : "") + "</div>" : "") +
      (state.pickDate ? '<input type="date" class="datein" id="ePick" aria-label="選日期" value="' + offToISO(t.off === null ? 0 : t.off) + '">' : "") + "</div></div>" +
    (state.dateAsk != null && t.rep ? '<div class="dateask" role="group" aria-labelledby="dateQ"><p class="note" id="dateQ">這是' + esc(ruleText(t.rep)) + (/\d$/.test(ruleText(t.rep)) ? " " : "") + "的事，改到" + (/^\d/.test(farLabel(state.dateAsk)) ? " " : "") + esc(farLabel(state.dateAsk)) + "：</p>" +
      '<div class="btnrow"><button type="button" class="ok" data-dateonce="1">只改這次</button>' +
      '<button type="button" class="cancel" data-dateall="1">以後都改成' + esc(ruleText(repMovedTo(t, state.dateAsk))) + "</button>" +
      '<button type="button" class="cancel" data-dateno="1">先不要</button></div></div>' : "") +
    (t.off !== null ? '<div class="field"><span class="fl">重複</span><div class="fc">' + sel("eRep", "重複", repOptions(t.rep), !!t.rep, IREP) +
      (t.rep && t.rep.type === "weekly" ? '<span class="pri3 days" role="group" aria-label="星期幾要做">' + WD1.map(function (n, i) {
        return '<button type="button" data-erepday="' + i + '" aria-pressed="' + (t.rep.days.indexOf(i) >= 0) + '" aria-label="週' + n + '">' + n + "</button>";
      }).join("") + "</span>" : "") + "</div></div>" : "") +
    (t.off !== null && t.rep ? (state.repMore ? repMoreHTML(!!t.rep.keep, t.rep.lead || 0, "e") : repFold(!!t.rep.keep, t.rep.lead || 0, "e")) : "") +
    (t.off !== null && !t.rep ? leadField(t.lead || 0, "e") : "") +
    '<div class="field"><span class="fl">事件</span><div class="fc">' + sel("eEv", "事件", groupOptions("ev", t.ev, "沒有事件", true), t.ev !== null, IFOLDER) +
      (state.newKind === "ev" ? newRow("ev") : "") + "</div></div>" +
    '<div class="field"><span class="fl">分類</span><div class="fc">' + sel("eCat", "分類", groupOptions("cat", t.cat, "不分類", true), t.cat !== null, ITAG) +
      (state.newKind === "cat" ? newRow("cat") : "") + "</div></div>" +
    '<div class="field"><span class="fl">重要性</span><div class="fc"><span class="pri3" role="group" aria-label="重要性">' + priButtons(t.pri, "epri") + "</span></div></div>" +
    (state.delAsk === t.id
      ? '<p class="note">這是重複的事，要怎麼處理？</p><div class="btnrow"><button type="button" class="cancel" data-delone="' + t.id + '">只跳過這次</button><button type="button" class="del" data-del="' + t.id + '">以後都不要</button><button type="button" class="cancel" data-delno="1">先不要</button></div>'
      : '<div class="btnrow"><button type="button" class="del" data-del="' + t.id + '">刪除</button><button type="button" class="cancel" data-cancel="1">取消</button><button type="button" class="ok" data-close="1">好了</button></div>');
}
function newRow(kind) {
  return '<div class="newrow"><input id="eNew" placeholder="新' + word(kind) + '的名字" aria-label="新' + word(kind) + '的名字"><button type="button" class="go" data-enewok="1">建立</button><button type="button" data-enewx="1">取消</button></div>';
}
function menuSheet() {
  var u = authUser(), acct;
  if (!usingDb) acct = '<p class="note">現在連不上雲端，資料先存在這台裝置。</p>';
  else if (u && !u.isAnonymous) acct = '<div class="menu"><div><span>已登入</span><small>' + esc(u.displayName || u.email || "Google 帳號") + "</small></div>" +
    '<button type="button" data-mi="signout"><span>登出</span><small>再登入就回來</small></button></div>';
  else acct = '<div class="menu"><button type="button" data-mi="signin"><span>用 Google 登入</span><small>換手機也看得到</small>' + CHEV + "</button></div>";
  return '<h3 class="menulogo"><picture><source srcset="icons/logo-dark.svg" media="(prefers-color-scheme: dark)"><img src="icons/logo-light.svg" alt="待辦誌 選單"></picture></h3>' + acct +
    '<div class="menu"><button type="button" data-mi="manage"><span>整理事件與分類</span><small>改名、刪除、新增</small>' + CHEV + "</button>" +
      '<button type="button" data-mi="export"><span>匯出備份</span><small>存成一個檔案</small></button></div>' +
    '<p class="note">左邊的圓圈點一下就是做完。重要性這樣看：</p>' + legend() +
    // the same 📁 / 🏷 marks the task list uses, so this doubles as their key
    '<p class="note">事件和分類在清單上這樣看：</p>' +
    '<div class="legend gl"><span>' + IFOLDS + "事件：一件大事底下的很多件小事，例如「小明的婚禮」</span><span>" + ITAGS + "分類：事情的種類，例如「採買」「醫療」</span></div>" +
    '<div class="btnrow"><button type="button" class="ok" data-close="1">好了</button></div>';
}
function manageSheet() {
  function sec(kind) {
    // the same marks the task list uses, so 📁 = 事件 and 🏷 = 分類 can be matched up here
    return '<div class="mgsec"><h4>' + (kind === "ev" ? IFOLDS : ITAGS) + word(kind) + "</h4>" + groupList(kind).map(function (g) {
      var n = tasks.filter(function (t) { return t[kind] === g.id; }).length, key = kind + "-" + g.id;
      return '<div class="mgrow"><input data-mname="' + key + '" value="' + esc(g.name) + '" placeholder="' + word(kind) + '名稱" aria-label="' + word(kind) + '名稱">' +
        '<span class="cnt">' + n + " 件</span>" +
        (state.confirmDel === key
          ? '<p class="warn">' + (kind === "ev" ? "刪除後，裡面的 " + n + " 件事會留著，只是不屬於任何事件。" : "刪除後，這 " + n + " 件事會變成不分類。") + '</p><button type="button" class="x" data-mdel="' + key + '">確定刪除</button><button type="button" class="x soft" data-mcancel="1">先不要</button>'
          : '<button type="button" class="x" data-mask="' + key + '">刪除</button>') + "</div>";
    }).join("") + '<button type="button" class="mgadd" data-madd="' + kind + '">＋ 新增' + word(kind) + "</button></div>";
  }
  return "<h3>整理事件與分類</h3>" + sec("ev") + sec("cat") + '<div class="btnrow"><button type="button" class="ok" data-close="1">好了</button></div>';
}
function historySheet() {
  // narrowed to one group, the header names it and says the same number its link on the 按事件 page said
  var title = "做完的紀錄", line = "這週做完 " + weekDone() + " 件";
  if (state.hev === HEV_NONE) { title = "沒有事件的事"; line = "這週做完 " + weekDone(function (t) { return t.ev === null; }) + " 件"; }
  else if (state.hev && gById("ev", state.hev)) { title = gName("ev", state.hev); line = "做完 " + tasks.filter(function (t) { return t.ev === state.hev && t.done && !t.missed; }).length + " 件"; }
  function opts(kind, cur, all) {
    return '<option value="">' + all + "</option>" + groupList(kind).map(function (g) { return '<option value="' + g.id + '"' + (String(g.id) === cur ? " selected" : "") + ">" + esc(g.name) + "</option>"; }).join("") +
      (kind === "ev" ? '<option value="' + HEV_NONE + '"' + (cur === HEV_NONE ? " selected" : "") + ">沒有事件的</option>" : "");
  }
  return '<div class="shead col"><div class="shrow"><div><h3>' + esc(title) + '</h3><p class="note">' + line + '</p></div><button type="button" class="ok" data-close="1">好了</button></div>' +
    '<label class="sbox">' + ISEARCH + '<input type="search" id="hq" placeholder="找做過的事，例如：繳費" aria-label="搜尋做完的事" value="' + esc(state.hq) + '"></label>' +
    '<div class="hfil">' + sel("hev", "只看哪個事件", opts("ev", state.hev, "全部事件"), !!state.hev, IFOLDER) + sel("hcat", "只看哪個分類", opts("cat", state.hcat, "全部分類"), !!state.hcat, ITAG) + "</div></div>" +
    '<div id="histList">' + histListHTML() + "</div>";
}
// a day in the record: 昨天 / 上週一 11/10 (the calendar week before this one) / 10/16 週四
function histDay(off) { var w = missWhen(off); return /^上/.test(w) ? w + " " + mdw(off).split(" ")[0] : off >= weekStartOff() ? dayLabel(off) : mdw(off); }
// shown without pressing 看更早: the last 7 days, and a missed turn from exactly 7 days ago (a weekly one is today's row again)
function inRecent(t) { return t.doneOff > -7 || (t.missed && t.doneOff >= -7); }
function histListHTML() {
  var done = tasks.filter(function (t) { return t.done; }).sort(function (a, b) { return b.doneOff - a.doneOff || (b.completedAt || "").localeCompare(a.completedAt || ""); });
  var recent = done.filter(inRecent), older = done.length - recent.length;
  var olderMiss = done.filter(function (t) { return !inRecent(t) && t.missed; }).length, olderDone = older - olderMiss;
  var list = state.histAll ? done : recent, days = [];
  list.forEach(function (t) { var d = days[days.length - 1]; if (!d || d.off !== t.doneOff) days.push(d = { off: t.doneOff, items: [] }); d.items.push(t); });
  if (!done.length) return '<p class="empty">還沒有做完的事。</p>';
  var html, q = state.hq.toLowerCase();
  if (q || state.hev || state.hcat) {
    var hits = done.filter(function (t) {
      if (state.hev && t.ev !== (state.hev === HEV_NONE ? null : state.hev)) return false;
      if (state.hcat && t.cat !== state.hcat) return false;
      return !q || [t.text, t.note || "", gName("ev", t.ev), gName("cat", t.cat)].join(" ").toLowerCase().indexOf(q) >= 0;
    });
    // things in no event pile up for good: like the header, show this week unless asked for more (a search looks everywhere)
    var weekOnly = state.hev === HEV_NONE && !q && !state.histAll, earlier = 0;
    if (weekOnly) { var ws = weekStartOff(); earlier = hits.filter(function (t) { return t.doneOff < ws; }).length; hits = hits.filter(function (t) { return t.doneOff >= ws; }); }
    if (!hits.length && !earlier) return '<p class="empty">紀錄裡找不到。如果是還沒做完的事，回首頁按放大鏡就能找到。</p>';
    var nMiss = hits.filter(function (t) { return t.missed; }).length;
    // the header already says how many were done when only an event is picked; a search or a category says what it found
    var said = q || state.hcat ? "找到 " + (hits.length - nMiss) + " 件做完" + (nMiss ? " · 另有 " + nMiss + " 次沒勾" : "") : nMiss ? "另有 " + nMiss + " 次沒勾，不算在做完裡" : "";
    html = (said ? '<p class="note">' + said + "</p>" : "") + '<div class="evbox">';
    var last = null;
    hits.forEach(function (t) {
      if (t.doneOff !== last) { html += '<h4 class="hday">' + esc(histDay(t.doneOff)) + "</h4>"; last = t.doneOff; }
      html += row(t, { ev: !state.hev, plain: true }); // narrowed to one group, its tag on every row says nothing
    });
    html += "</div>";
    if (earlier) html += '<button type="button" class="morebtn" data-histall="1">看更早的紀錄 · ' + earlier + " 件</button>";
    else if (state.hev === HEV_NONE && state.histAll && !q) html += '<button type="button" class="morebtn" data-histall="1">只看這週</button>';
    return html;
  }
  // one short line; how to fix a 沒勾 turn is said on that row itself
  html = '<p class="note">做完的事會自動收到這裡。</p>';
  if (days.length) html += '<div class="ranges">' + days.map(function (d) {
    var open = state.histOpen[d.off] !== undefined ? state.histOpen[d.off] : d.off === 0;
    // 沒勾 turns are listed with the day but not counted as done
    var nMiss = d.items.filter(function (t) { return t.missed; }).length, nDone = d.items.length - nMiss;
    var cnt = (nDone ? nDone + " 件" : "") + (nMiss ? (nDone ? " · " : "") + "沒勾 " + nMiss : "");
    return '<div class="range"><button type="button" class="rhead" data-hday="' + d.off + '" aria-expanded="' + open + '"><span class="rl">' + esc(histDay(d.off)) +
      '</span><span class="rc">' + cnt + '</span><span class="rp">' + (open ? "" : esc(d.items[0].text) + (d.items.length > 1 ? " 等" : "")) + "</span>" + CHEV + "</button>" +
      (open ? '<div class="rbody">' + d.items.map(function (t) { return row(t, { ev: true, plain: true }); }).join("") + "</div>" : "") + "</div>";
  }).join("") + "</div>";
  else html += '<p class="empty">最近 7 天沒有做完的事。</p>';
  if (older) html += '<button type="button" class="morebtn" data-histall="1">' + (state.histAll ? "只看最近 7 天" : "看更早的紀錄" + (olderDone ? " · " + olderDone + " 件" : "") + (olderMiss ? " · 沒勾 " + olderMiss + " 件" : "")) + "</button>";
  return html;
}
function drawSheet() {
  var s = state.sheet; if (!s) return;
  sheetEl.setAttribute("aria-label", SHEET_LABEL[s.type] || "編輯");
  sheetEl.classList.toggle("tall", s.type === "history");
  var sf = focusSel(sheetEl);
  if (s.type === "task") { var t = byId(s.id); if (t) sheetEl.innerHTML = taskSheet(t); }
  else if (s.type === "menu") sheetEl.innerHTML = menuSheet();
  else if (s.type === "manage") sheetEl.innerHTML = manageSheet();
  else sheetEl.innerHTML = historySheet();
  refocus(sheetEl, sf);
  sheetEl.querySelectorAll(".notein").forEach(fitNote);
  scheduleSync();
}
// a note box as tall as its text (from 3 lines up), so a long note reads without scrolling inside the box
function fitNote(el) { el.style.height = "auto"; el.style.height = el.scrollHeight + 2 + "px"; }
function addNewSheet() {
  var t = byId(state.sheet.id), input = document.getElementById("eNew"), v = input ? input.value.trim() : "";
  if (v) t[state.newKind] = makeGroup(state.newKind, v).id;
  state.newKind = null; drawSheet();
}
