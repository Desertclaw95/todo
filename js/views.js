// Drawing the screens: task rows, today/event/urgent/search views, account hint.
"use strict";

// ---- focus: redraws replace innerHTML, so note what had the keyboard / screen reader focus and put it back ----
function focusSel(root) {
  var el = document.activeElement;
  if (!el || el === root || !root.contains(el)) return null;
  if (el.id) return "#" + el.id;
  for (var i = 0; i < el.attributes.length; i++) {
    var a = el.attributes[i];
    if (a.name.indexOf("data-") === 0) return el.tagName.toLowerCase() + "[" + a.name + '="' + a.value.replace(/["\\]/g, "\\$&") + '"]';
  }
  return null;
}
function refocus(root, s) {
  if (!s) return;
  var el = root.querySelector(s);
  if (!el || document.activeElement === el) return;
  // on a phone, focusing a dropdown or a date/time field opens its picker again: right after a pick that reads as
  // the menu popping up twice. there, leave focus off it (keyboard users on a computer still get it back)
  if (TOUCH && (el.tagName === "SELECT" || (el.tagName === "INPUT" && /^(date|time|datetime-local|month)$/.test(el.type)))) return;
  el.focus({ preventScroll: true });
}
var TOUCH = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

// ---- rows ----
// opt: { when: show the date, ev: show the event tag, cat: show the category, late: show move buttons }
function row(t, opt) {
  var meta = [];
  if (t.missed) meta.push('<span class="missedtag">沒勾</span>' + (opt.plain ? '<span class="misshint">有做的話點圓圈</span>' : ""));
  // a countdown; the date is left out when the rule already says it (每年 11/21, 每月 14 號)
  var ruleSaysDate = t.rep && (t.rep.type === "yearly" || t.rep.type === "monthly");
  if (opt.soon) { meta.push('<span class="soon">再 ' + t.off + " 天</span>"); if (!ruleSaysDate) meta.push("<span>" + esc(opt.short ? mdw(t.off) : farLabel(t.off)) + "</span>"); if (!t.rep && t.time && !t.done) meta.push('<span class="tm">' + t.time + "</span>"); }
  else if (!opt.late && !opt.when && t.time && !t.done) meta.push('<span class="tm">' + t.time + "</span>");
  if (opt.late) meta.push('<span class="hot">晚了 ' + (-t.off) + " 天</span>");
  else if (opt.when) meta.push(t.missed ? "<span>" + esc(dayLabel(t.doneOff)) + "</span>" : t.done ? "<span>" + esc(dayLabel(t.doneOff)) + "做完</span>" : t.off === null ? "<span>沒有日期</span>" : isLate(t) ? '<span class="hot">晚了 ' + (-t.off) + " 天</span>" : '<span class="' + (t.time ? "tm" : "") + '">' + esc(whenText(t)) + "</span>");
  if (t.rep && !t.done) meta.push('<span class="repm">' + IREPS + esc(ruleText(t.rep)) + "</span>");
  if (t.pri === "low" && !t.done && !isLate(t)) meta.push('<span class="lowtxt">不急</span>');
  // where it belongs, as its own group: on a narrow screen the event and the category move to the next line together
  var grp = [];
  // the event: a folder mark, written the same way as the category and the repeat rule
  if (opt.ev && t.ev !== null) grp.push('<span class="evtag">' + IFOLDS + '<span class="cn"><span class="sr-only">事件：</span>' + esc(gName("ev", t.ev)) + "</span></span>");
  // the category: a tag mark tells it apart from the date and 不急, which are the same grey
  if (opt.cat && t.cat !== null) grp.push('<span class="cattag">' + ITAGS + '<span class="cn"><span class="sr-only">分類：</span>' + esc(gName("cat", t.cat)) + "</span></span>");
  // the note's first line, right under the title, so it can be read without opening the task
  var nline = t.note ? t.note.trim().split("\n")[0].trim() : "";
  var npv = nline ? '<span class="npv">' + INOTE.replace('width="16" height="16"', 'width="13" height="13"') + "<span>" + esc(nline) + "</span></span>" : "";
  var shownDone = (t.done && !t.missed) || !!pending[t.id];
  var said = meta.concat(grp).map(function (m) { return m.replace(/<[^>]+>/g, ""); }).concat(nline ? ["備註：" + nline] : []).join("，");
  // four or more things do not share one line: where it belongs goes on a line of its own (three or fewer stay on one).
  // a late row is narrower (改日子 sits on its right): there where it belongs always takes the next line, so late rows line up
  var stack = opt.late || meta.length + grp.length >= 4;
  var metaHTML = !meta.length && !grp.length ? "" : '<span class="meta' + (meta.length && grp.length ? " g2" + (stack ? " stack" : "") : "") + '">' + (meta.length && grp.length
    ? '<span class="mg">' + meta.join("") + '</span><span class="mg own">' + grp.join("") + "</span>"
    : meta.join("") + grp.join("")) + "</span>";
  var tag = opt.plain ? "div" : 'button type="button"', tagEnd = opt.plain ? "div" : "button";
  // a 過了就算了 countdown (a birthday) is there to be noticed, not finished early: no ring. a one-off thing can be done early
  var noCheck = opt.soon && !t.done && !!t.rep && !t.rep.keep;
  return '<div class="task' + (t.missed ? " missed" : shownDone ? " done" : t.pri === "low" ? " low" : "") + '" data-flip-id="t' + esc(String(t.id)) + '">' +
    (noCheck ? '<span class="ck none" aria-hidden="true">' + ICAL.replace(' class="lead"', "") + "</span>" :
    '<button type="button" class="ck p-' + t.pri + (shownDone ? " done" : "") + '" data-check="' + t.id + '" aria-label="' + (t.missed ? "其實有做：" : t.done ? "改回還沒做：" : "完成" + (t.pri === "high" ? "（重要）" : t.pri === "low" ? "（不急）" : "") + "：") + esc(t.text) + '"><i>' + (shownDone ? TICK : "") + "</i></button>") +
    '<div class="tbody"><' + tag + ' class="txt"' + (opt.plain ? "" : ' data-open="' + t.id + '" aria-label="修改：' + (t.pri === "high" && !t.done ? "重要，" : "") + esc(t.text) + (said ? "，" + said : "") + '"') + "><strong>" + (t.pri === "high" && !t.done ? '<span class="imp ti">重要</span>' : "") + esc(t.text) + "</strong>" +
      metaHTML + npv + "</" + tagEnd + ">" +
    "</div>" + (opt.late ? reschedHTML(t) : "") + "</div>";
}
function reschedHTML(t) {
  // a repeating one can also skip this turn; it is the first choice, with the next date spelled out
  var nx = t.rep ? nextOff(t, true) : null;
  return '<span class="resched">' + ICAL.replace('class="lead"', 'class="rcal"') + '<span class="rtx" aria-hidden="true">改日子</span><select data-resched="' + t.id + '" aria-label="改日子' + (nx !== null ? "或跳過" : "") + "：" + esc(t.text) + '">' +
    '<option value="" selected disabled>改到…</option>' +
    (nx !== null ? '<option value="skip">跳過這次（下次 ' + esc(farLabel(nx)) + "）</option>" : "") +
    '<option value="0">今天</option>' + laterOptions() + "</select></span>";
}

// ---- render ----
// opts (one draw only): noFlip — a fold is opening and grows by itself; added — id of a task just added from the box
function render(opts) {
  opts = opts || {};
  // missed 過了就算了 turns move on here (after loading, after the day changes); not while a task is being edited
  if (!state.loading && !state.sheet) rollMissed();
  var open = tasks.filter(function (t) { return !t.done; });
  var late = open.filter(isLate).sort(sortTasks);
  var today = open.filter(function (t) { return t.off === 0; }).sort(sortTasks);
  var doneToday = tasks.filter(function (t) { return t.done && !t.missed && t.doneOff === 0; });
  var h = new Date().getHours(), hi = h < 11 ? "早安" : h < 18 ? "午安" : "晚安";
  // today's count here matches the card's 「排了 N 件」 (minus what is done); late things are said separately
  var line, L = late.length ? late.length + " 件晚了" : "";
  if (today.length) line = "今天還有 " + today.length + " 件要做" + (L ? "，另外 " + L : "") + "。";
  else if (L) line = (doneToday.length ? "今天排的事做完了，" : "今天沒有排事，") + "還有 " + L + "。";
  else line = doneToday.length ? "今天的事都做完了。" : "今天沒有排事情。";
  document.getElementById("date").textContent = (T0.getMonth() + 1) + " 月 " + T0.getDate() + " 日 · " + WD[T0.getDay()];
  document.getElementById("hello").textContent = hi + "，" + (state.loading ? "正在讀取你的待辦…" : line);
  if (state.loading) { document.getElementById("viewSeg").hidden = true; document.getElementById("main").innerHTML = ""; renderDock(); return; }

  var hotN = late.length + soonImp(open).length;
  document.getElementById("viewSeg").innerHTML =
    '<button type="button" data-view="date" aria-pressed="' + (state.view === "date") + '">按日期</button>' +
    '<button type="button" data-view="ev" aria-pressed="' + (state.view === "ev") + '">按事件</button>' +
    '<button type="button" data-view="hot" aria-pressed="' + (state.view === "hot") + '" aria-label="急的，' + hotN + " 件" + (late.length ? "，其中 " + late.length + " 件晚了" : "") + '">急的' +
      (hotN ? '<span class="hotdot' + (late.length ? "" : " imp") + '" aria-hidden="true"></span>' : "") + "</button>";
  document.getElementById("viewSeg").hidden = searchActive();
  renderHint();

  var main = document.getElementById("main"), mf = focusSel(main);
  // rows slide from where they were to where they now are; not when the page itself changed (another view, search)
  // (a fold opening skips it: the fold's own grow animation moves what is below)
  var flipKey = state.view + (searchActive() ? "|s" : ""), flipSt = null, sameView = state.flipKey === flipKey;
  if (canFlip() && sameView && !opts.noFlip) flipSt = Flip.getState(main.querySelectorAll(".task[data-flip-id]"));
  state.flipKey = flipKey;
  if (searchActive()) main.innerHTML = searchHTML(open);
  else if (state.view === "date") main.innerHTML = dateHTML(open, late, today, doneToday);
  else if (state.view === "hot") main.innerHTML = hotHTML(open, late);
  else main.innerHTML = eventHTML(open, sameView);
  refocus(main, mf);
  // a new row on screen drops in from the box; off screen it just fades in with the others
  var added = opts.added ? animAdded(main.querySelector('.task[data-flip-id="t' + opts.added + '"]')) : null;
  // the added row has its own tween; leaving it out of Flip keeps the two from fighting over it
  if (flipSt) Flip.from(flipSt, {
    targets: Array.prototype.filter.call(main.querySelectorAll(".task[data-flip-id]"), function (el) { return el !== added; }),
    duration: 0.3, ease: "power2.out", simple: true,
    onEnter: function (els) { return gsap.fromTo(els, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out", clearProps: "opacity,transform", onInterrupt: clearMotion(els) }); }
  });
  growBars(main, doneToday.length);
  renderDock();
  scheduleSync();
}
// progress bars (today's, each event's; data-bar is "today" or the event id) grow from the width they had last draw.
// a nod when more things were finished since then, in any view (a pile that got smaller is not progress); at 100% a shine
function growBars(main, doneTodayN) {
  var cnt = { today: doneTodayN }, prev = state.doneCnt, bars = main.querySelectorAll(".pbar i[data-bar]");
  tasks.forEach(function (t) { if (t.ev !== null && t.done && !t.missed) cnt[t.ev] = (cnt[t.ev] || 0) + 1; });
  state.doneCnt = cnt;
  bars.forEach(function (bi) {
    var k = bi.getAttribute("data-bar"), p = +bi.getAttribute("data-pct");
    if (prev && (cnt[k] || 0) > (prev[k] || 0) && canAnim()) {
      bi.parentNode.classList.add(p === 100 ? "full" : "bump");
      var nb = k === "today" && main.querySelector(".hero-h .prog b"); if (nb) nb.classList.add("pop");
    }
    state.barPct[k] = p;
  });
  if (bars.length) requestAnimationFrame(function () { requestAnimationFrame(function () { bars.forEach(function (bi) { bi.style.width = bi.getAttribute("data-pct") + "%"; }); }); });
}
// the width a bar starts its grow from: where it stood last draw, or straight at its value the first time
function barFrom(k, pct) { return state.barPct[k] != null ? state.barPct[k] : pct; }
// GSAP and Flip load from a CDN without blocking: until they arrive (or if they never do) things just jump as before
function canAnim() { return !REDUCED && !state.loading && !!window.gsap; }
function canFlip() {
  if (!canAnim() || !window.Flip) return false;
  gsap.registerPlugin(Flip); // registering again is a no-op
  return true;
}
// a fold (接下來's ranges, a day in the record): its body grows out of the head, or shrinks back into it before it goes
function foldParts(head) {
  var body = head && head.nextElementSibling;
  return body && body.classList.contains("rbody") ? { body: body, chev: head.querySelector(".chev") } : null;
}
function animOpen(head) {
  var f = foldParts(head);
  if (!f || !canAnim()) return;
  if (f.chev) gsap.fromTo(f.chev, { rotation: 0 }, { rotation: 90, duration: 0.2, ease: "power2.out", clearProps: "transform", overwrite: true });
  gsap.from(f.body, { height: 0, opacity: 0, overflow: "hidden", duration: 0.25, ease: "power2.out", clearProps: "height,opacity,overflow", overwrite: true });
}
function animClose(head, done) {
  var f = foldParts(head);
  if (!f || !canAnim()) { done(); return; }
  if (f.chev) gsap.to(f.chev, { rotation: 0, duration: 0.18, ease: "power2.in", overwrite: true });
  gsap.to(f.body, { height: 0, opacity: 0, overflow: "hidden", duration: 0.18, ease: "power2.in", onComplete: done, overwrite: true });
}
// a task just added drops into the list from the box it was typed in. Returns the row when it does,
// null when it cannot (no GSAP, reduced motion, or the row landed off screen)
function animAdded(el) {
  var dock = document.getElementById("dock");
  if (!el || !dock || !canAnim()) return null;
  var r = el.getBoundingClientRect(), top = dock.getBoundingClientRect().top;
  if (r.bottom < 0 || r.top > top) return null;
  gsap.fromTo(el, { y: Math.min(top - r.top, 240), opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.35, ease: "power3.out", clearProps: "opacity,transform", onInterrupt: clearMotion(el) });
  return el;
}
// a tween cut short must not leave a row see-through or out of place
function clearMotion(els) { return function () { gsap.set(els, { clearProps: "opacity,transform" }); }; }
// an opened fold that would end up under the add box scrolls up along with its growing (measured at full height,
// scrollHeight, so it need not wait for the grow), but never so far that its own head leaves the top
function revealFold(head) {
  var f = foldParts(head), dock = document.getElementById("dock");
  if (!f || !dock) return;
  var hr = head.getBoundingClientRect();
  var over = Math.min(hr.bottom + f.body.scrollHeight - dock.getBoundingClientRect().top + 16, hr.top - 16);
  if (over > 0) window.scrollBy({ top: over, behavior: REDUCED ? "auto" : "smooth" });
}
// the moment a row is ticked, the bars it belongs to step forward (the row itself folds away after);
// the counts are noted so the draw that follows does not nod a second time
function tickPreview(t) {
  if (!canAnim() || !state.doneCnt) return;
  var main = document.getElementById("main");
  function step(k, done, total) {
    var bi = main.querySelector('.pbar i[data-bar="' + k + '"]'); if (!bi || !total) return;
    var p = Math.round(done / total * 100), bar = bi.parentNode;
    bar.classList.remove("bump", "full"); void bar.offsetWidth; bar.classList.add(p === 100 ? "full" : "bump");
    bi.style.width = p + "%"; bi.setAttribute("data-pct", p);
    state.barPct[k] = p; state.doneCnt[k] = (state.doneCnt[k] || 0) + 1;
    return done;
  }
  var openToday = tasks.filter(function (x) { return !x.done && x.off === 0 && x !== t; }).length;
  var doneToday = tasks.filter(function (x) { return x.done && !x.missed && x.doneOff === 0; }).length + 1;
  var n = step("today", doneToday, openToday + doneToday), b = main.querySelector(".hero-h .prog b");
  if (n && b) { b.textContent = n; b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
  if (t.ev !== null) {
    var mine = tasks.filter(function (x) { return x.ev === t.ev && !x.missed; });
    step(String(t.ev), mine.filter(function (x) { return x.done; }).length + 1, mine.length);
  }
}
function searchActive() { return state.searching && (state.q || state.cat || state.sev); }

// anonymous users: say once in a while that the data is tied to this browser, until they sign in
var HINT_KEY = "todo-hint-until";
function renderHint() {
  var el = document.getElementById("acctHint"), u = authUser(), show = false;
  if (usingDb && u && u.isAnonymous && tasks.length >= 3 && !searchActive()) {
    var until = 0; try { until = +localStorage.getItem(HINT_KEY) || 0; } catch (err) { /* show it */ }
    show = Date.now() > until;
  }
  el.hidden = !show;
  if (show && !el.firstChild) el.innerHTML = "<p>還沒登入，資料只綁在這個瀏覽器。清除瀏覽資料或換手機就找不回來。</p>" +
    '<button type="button" class="linkbtn" data-hintsign="1">用 Google 登入</button>' +
    '<button type="button" class="hx" data-hintx="1" aria-label="先不要，兩週後再提醒">' + XS + "</button>";
}
// moving every late thing at once; with only one, its own date menu already does this, so nothing is shown
function lateActions(n) {
  if (n < 2) return "";
  var opts = '<option value="" selected disabled>改到哪天</option>' + laterOptions();
  return '<div class="lateact"><button type="button" class="lpill" data-allmove="1">都改到今天</button>' +
    '<span class="lpill">' + ICAL.replace(' class="lead"', "") + "都改到別天" +
      '<select id="lateTo" aria-label="把晚了的事全部改到哪天">' + opts + "</select></span></div>" +
    (state.latePick ? '<div class="newrow"><input type="date" id="latePick" aria-label="選日期" min="' + offToISO(0) + '"><button type="button" data-latex="1">取消</button></div>' : "");
}
// 昨天 / 11/12 週四 / 上週一 / 10/16: how long ago a missed turn was, said the way people say it.
// 上週X only when the day really is in the calendar week before this one (Monday to Sunday)
function missWhen(off) {
  var weekStart = weekStartOff();
  if (off >= weekStart) return dayLabel(off);
  if (off >= weekStart - 7) return "上" + WD[dateAt(off).getDay()];
  return mdw(off).split(" ")[0];
}
// missed turns in the record's default window (last 7 days, 7 days ago included): counted at the foot of the today card
function recentMissed() {
  return tasks.filter(function (t) { return t.missed && t.doneOff != null && inRecent(t); }).length;
}// done this week (Monday on), the same number on the home screen and in the record
// when an event's last thing was finished (ISO; "" if never)
function lastDoneAt(evId) { return tasks.filter(function (t) { return t.ev === evId && t.done && !t.missed; }).map(function (t) { return t.completedAt || ""; }).sort().pop() || ""; }
// how many were finished this week (missed turns do not count); pred narrows it, e.g. to things in no event
function weekDone(pred) {
  var weekStart = weekStartOff();
  return tasks.filter(function (t) { return t.done && !t.missed && t.doneOff != null && t.doneOff >= weekStart && (!pred || pred(t)); }).length;
}
function lateBand(late) {
  var ls = late.slice(0, LATE_MAX);
  return '<div class="lateband"><h3>晚了 ' + late.length + " 件</h3>" +
    ls.map(function (t) { return row(t, { late: true, ev: true, cat: true }); }).join("") +
    (late.length > LATE_MAX ? '<button type="button" class="morebtn" data-view="hot">還有 ' + (late.length - LATE_MAX) + " 件晚了，到「急的」看</button>" : "") +
    lateActions(late.length) + "</div>";
}

function dateHTML(open, late, today, doneToday) {
  // progress is about what was planned for today (and whatever got done today); late things nag in their own band
  var total = today.length + doneToday.length, pct = total ? Math.round(doneToday.length / total * 100) : 0;
  var html = '<section class="hero" aria-labelledby="todayH"><div class="hero-h"><h2 id="todayH" tabindex="-1">今天</h2>' +
    (total ? '<span class="prog">排了 ' + total + " 件，做完 <b>" + doneToday.length + "</b></span>" : "") + "</div>" +
    (total ? '<div class="pbar" role="img" aria-label="今天 ' + total + " 件，做完 " + doneToday.length + ' 件"><i data-bar="today" data-pct="' + pct + '" style="width:' + barFrom("today", pct) + '%"></i></div>' : "");
  if (late.length) html += lateBand(late);
  if (!today.length) html += '<p class="empty">' + (doneToday.length ? "今天排的事都做完了，辛苦了。" : late.length ? "今天沒有排其他事。" : "今天沒有排事，可以從下面加一件。") + "</p>";
  html += peek(today, TODAY_MAX, state.todayAll).map(function (t) { return row(t, { ev: true, cat: true }); }).join("");
  if (today.length > TODAY_MAX) html += '<button type="button" class="morebtn" data-todayall="1">' + (state.todayAll ? "收起來" : "看全部 " + today.length + " 件") + "</button>";
  var soon = open.filter(inSoonBand).sort(sortTasks);
  var anyDone = tasks.some(function (t) { return t.done; });
  // the card's foot: today's finished ones, and the 誌 half of the name, a look back at the week, one tap from the record
  if (doneToday.length || anyDone) {
    var wk = weekDone(), wm = recentMissed();
    html += '<div class="herofoot">' +
      (doneToday.length ? '<button type="button" class="morebtn donebtn" data-donetoday="1" aria-expanded="' + state.showDoneToday + '">今天做完的 ' + doneToday.length + " 件" + CHEV + "</button>" : "") +
      (anyDone ? '<button type="button" class="morebtn weekbtn" data-history="1">' + (wk ? "這週做完 " + wk + " 件" : "做完的紀錄") + CHEV + "</button>" : "") +
      (wm ? '<button type="button" class="morebtn weekbtn" data-history="1" data-hmiss="1">最近 7 天有 ' + wm + " 件沒勾到" + CHEV + "</button>" : "") + "</div>";
    if (state.showDoneToday) html += doneToday.map(function (t) { return row(t, { ev: true, cat: true }); }).join("");
  }
  html += "</section>";

  // 提早看到: things set to show up early (repeating or one-off) whose day is coming, as countdowns of their own, outside the card of things to finish today
  if (soon.length) html += '<section class="soonsec" aria-labelledby="soonH"><h2 class="sech" id="soonH">快到了</h2><div class="soonbox">' +
    soon.map(function (t) { return row(t, { soon: true, ev: true, cat: true }); }).join("") + "</div></section>";

  // things already counted down in 快到了 are not listed a second time below; only ranges that hold something are shown
  var rows = RANGES.map(function (r) { return { r: r, items: open.filter(function (t) { return !inSoonBand(t) && rangeOf(t) === r[0]; }).sort(sortTasks) }; }).filter(function (x) { return x.items.length; });
  html += '<section class="nextsec" aria-labelledby="nextH"><h2 class="sech" id="nextH">接下來</h2>' + (rows.length ? "" : '<p class="empty">之後還沒有排事情。</p>') + '<div class="ranges">' + rows.map(function (x) {
    var r = x.r, items = x.items;
    var isOpen = state.openRange === r[0] && items.length;
    var preview = items.length ? items[0].text + (items.length > 1 ? " 等" : "") : "沒有事情";
    return '<div class="range"><button type="button" class="rhead" data-range="' + r[0] + '" aria-expanded="' + !!isOpen + '" aria-label="' + r[1] + "，" + items.length + " 件，" + esc(preview) + '">' +
      '<span class="rl">' + r[1] + '</span><span class="rc">' + items.length + ' 件</span><span class="rp">' + (isOpen ? "" : esc(preview)) + "</span>" + (items.length ? CHEV : "") + "</button>" +
      (isOpen ? '<div class="rbody">' + (r[0] === "rep" ? repRangeHTML(items) : items.map(function (t) { return row(t, { when: r[0] !== "tomorrow" && r[0] !== "nodate", ev: true, cat: true }); }).join("")) + "</div>" : "") + "</div>";
  }).join("") + "</div></section>";
  return html;
}

// 重複的事: birthdays and bills a week or more away, by month, each with how far off it is
function repRangeHTML(items) {
  var html = '<p class="rnote">一週以後的重複事放這裡，日子近了會移到上面。</p>', last = null;
  items.forEach(function (t) {
    var d = dateAt(t.off), key = d.getFullYear() + "-" + d.getMonth();
    if (key !== last) { html += '<h3 class="hday">' + (d.getFullYear() !== T0.getFullYear() ? d.getFullYear() + " 年 " : "") + (d.getMonth() + 1) + " 月</h3>"; last = key; }
    html += row(t, { soon: true, ev: true, cat: true, short: true });
  });
  return html;
}
// the first n of a list, plus any task just added from the box (so it is seen landing even in a folded list)
function peek(list, n, all) {
  return all ? list : list.filter(function (t, i) { return i < n || state.pinned[t.id]; });
}
// M/D (with the year when it is not this year) of an ISO time
function shortDate(iso) {
  var d = new Date(iso);
  return (d.getFullYear() !== T0.getFullYear() ? d.getFullYear() + "/" : "") + (d.getMonth() + 1) + "/" + d.getDate();
}
// a finished event, as a small card to look back on: its name, from when to when, how many things; it opens its record
function memoCard(g) {
  var mine = tasks.filter(function (t) { return t.ev === g.id && t.done && !t.missed; });
  var from = mine.concat(gById("ev", g.id) || []).map(function (x) { return x.createdAt; }).filter(Boolean).sort()[0];
  var to = mine.map(function (t) { return t.completedAt; }).filter(Boolean).sort().pop();
  var a = from ? shortDate(from) : "", b = to ? shortDate(to) : "", span = a && b && a !== b ? a + " – " + b : b || a;
  var sub = (span ? span + " · " : "") + "做了 " + g.done + " 件";
  return '<button type="button" class="memo" data-history="1" data-hev="' + esc(String(g.id)) + '" aria-label="' + esc(g.name) + "，" + sub + '，看做完的">' +
    '<span class="mt">' + IFOLDER.replace(' class="lead"', "") + '<span class="mn">' + esc(g.name) + '</span></span><span class="ms">' + sub + "</span>" + CHEV + "</button>";
}
function eventHTML(open, sameView) {
  function mk(id, name) {
    var mine = tasks.filter(function (t) { return t.ev === id && !t.missed; });
    var op = mine.filter(function (t) { return !t.done; }).sort(sortTasks);
    var offs = op.filter(function (t) { return t.off !== null; }).map(function (t) { return t.off; });
    return { id: id, name: name, open: op, total: mine.length, done: mine.length - op.length, rank: offs.length ? Math.min.apply(null, offs) : op.length ? 1e5 : 1e6 };
  }
  // no events yet: one big 「沒有事件的事」 pile would just repeat the date view, so say what events are for instead
  if (!events.length) return '<div class="evempty"><p class="empty">還沒有事件。事件是一件大事底下的很多件小事，例如「小明的婚禮」「搬家」。</p>' +
    '<p class="empty">在下面寫一件事，按「歸類」，在事件選「＋ 新增事件…」就能建立。</p></div>';
  // an event with everything done becomes a card at the end. One that got its last tick just now keeps its place
  // (and its full section, to show 6 / 6 and the shine) until the view is left
  var prevRank = sameView ? state.evRank : {}, memos = [];
  var list = events.map(function (g, i) { var m = mk(g.id, g.name); m.ord = i; return m; }).filter(function (m) {
    if (m.total && !m.open.length) { if (prevRank[m.id] == null) { memos.push(m); return false; } m.rank = prevRank[m.id]; m.stay = true; }
    return true;
  }).sort(function (a, b) { return a.rank - b.rank || a.ord - b.ord; });
  state.evRank = {}; list.forEach(function (m) { state.evRank[m.id] = m.rank; });
  memos.sort(function (a, b) { return lastDoneAt(b.id).localeCompare(lastDoneAt(a.id)); });
  var none = mk(null, "沒有事件的事");
  none.wk = weekDone(function (t) { return t.ev === null; });
  if (none.open.length) { var at = 0; while (at < list.length && (list[at].open.length || list[at].stay)) at++; list.splice(at, 0, none); }
  var memoHTML = memos.length ? '<section class="memos" aria-labelledby="memoH"><h2 class="sech" id="memoH">做完的事件</h2>' + memos.map(memoCard).join("") + "</section>" : "";
  if (!list.length && memos.length) return '<div class="evlist">' + memoHTML + "</div>";
  if (!list.length) return '<p class="empty">還沒有事件。在下面寫一件事，按「歸類」，在事件選「＋ 新增事件…」就能建立。</p>';
  return '<div class="evlist">' + list.map(function (g) {
    var key = g.id === null ? "none" : String(g.id), all = !!state.openEv[key];
    var shown = peek(g.open, EV_PEEK, all), pct = g.total ? Math.round(g.done / g.total * 100) : 0;
    var h = '<section class="evsec" aria-labelledby="ev-' + key + '"><div class="evh"><h2 id="ev-' + key + '"' + (g.id === null ? ' class="plain"' : "") + ">" + esc(g.name) + "</h2>" +
      '<button type="button" class="iconbtn" data-evadd="' + (g.id === null ? "" : g.id) + '" aria-label="在「' + esc(g.name) + '」加一件">' + PLUS + "</button></div>";
    // the progress line, under the title and away from ＋. An event has an end, so it counts everything (N / M);
    // 沒有事件的事 never all gets done, so it says what is left and what was finished this week.
    // with something finished the count is a link to the record, already narrowed to this group
    function recLink(txt) { return '<button type="button" class="cnt cntbtn" data-history="1" data-hev="' + (g.id === null ? HEV_NONE : esc(String(g.id))) + '" aria-label="' + esc(g.name) + "，" + txt + '，看做完的">' + txt + CHEV + "</button>"; }
    var cnt = g.id !== null ? (g.done ? recLink(g.done + " / " + g.total + " 做完") : '<span class="cnt">' + g.done + " / " + g.total + " 做完</span>")
      : '<span class="cnt">還有 ' + g.open.length + " 件</span>" + (g.wk ? recLink("這週做完 " + g.wk + " 件") : "");
    if (g.id === null || g.total) h += '<div class="evprog">' + cnt +
      (g.id !== null ? '<div class="pbar" role="img" aria-label="' + esc(g.name) + "完成 " + pct + '%"><i data-bar="' + esc(key) + '" data-pct="' + pct + '" style="width:' + barFrom(key, pct) + '%"></i></div>' : "") + "</div>";
    h += '<div class="evbox">' + (g.open.length ? shown.map(function (t) { return row(t, { when: true, cat: true }); }).join("") :
      '<p class="empty">' + (g.total ? "這個事件的事都做完了。" : "還沒有事情，按右上角的加號加一件。") + "</p>") +
      (g.open.length > EV_PEEK ? '<button type="button" class="morebtn" data-evall="' + key + '">' + (all ? "收起來" : "看全部 " + g.open.length + " 件") + "</button>" : "") + "</div></section>";
    return h;
  }).join("") + memoHTML + "</div>";
}

function soonImp(open) { return open.filter(function (t) { return t.pri === "high" && t.off !== null && t.off >= 0 && t.off <= 7; }).sort(sortTasks); }
function hotHTML(open, late) {
  var imp = soonImp(open), laterImp = open.filter(function (t) { return t.pri === "high" && !inSoonBand(t) && (t.off === null || t.off > 7); }).length;
  var soonHigh = open.filter(function (t) { return t.pri === "high" && inSoonBand(t) && t.off > 7; }).length;
  var elsewhere = (soonHigh ? "「快到了」裡有 " + soonHigh + " 件重要的事。" : "") + (laterImp ? "更之後還有 " + laterImp + " 件重要的事。" : "");
  // the later ones live in 按日期's 接下來: one tap takes you there, opened at their row when they all sit in one
  var lr = {}; open.forEach(function (t) { if (t.pri === "high" && !inSoonBand(t) && (t.off === null || t.off > 7)) lr[rangeOf(t)] = 1; });
  var lrk = Object.keys(lr), goBtn = laterImp ? '<button type="button" class="morebtn" data-view="date"' + (lrk.length === 1 ? ' data-openr="' + lrk[0] + '"' : "") + ">到「按日期」看" + CHEV + "</button>" : "";
  if (!late.length && !imp.length) return '<p class="empty">現在沒有急的事，可以照自己的步調來。' + elsewhere + "</p>" + goBtn;
  var h = '<div class="hotlist"><h2 class="sr-only">急的</h2><p class="lead">晚了的事，加上 7 天內要做的重要事，都在這裡。</p>';
  if (late.length) h += '<section class="lateband" aria-labelledby="hotLate"><h3 id="hotLate">晚了 ' + late.length + " 件</h3>" +
    late.map(function (t) { return row(t, { late: true, ev: true, cat: true }); }).join("") + lateActions(late.length) + "</section>";
  if (imp.length) h += '<section class="evbox" aria-labelledby="hotImp"><h3 class="hday" id="hotImp">重要（7 天內）· ' + imp.length + " 件</h3>" +
    imp.map(function (t) { return row(t, { when: true, ev: true, cat: true }); }).join("") + "</section>";
  if (elsewhere) h += '<p class="lead">' + elsewhere + "</p>" + goBtn;
  return h + "</div>";
}

function searchHTML(open) {
  var q = state.q.toLowerCase();
  var hits = tasks.filter(function (t) {
    if (state.cat && t.cat !== state.cat) return false;
    if (state.sev && t.ev !== state.sev) return false;
    if (!q) return true;
    return [t.text, t.note || "", gName("ev", t.ev), gName("cat", t.cat)].join(" ").toLowerCase().indexOf(q) >= 0;
  }).sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0) || sortTasks(a, b); });
  return '<section class="evbox" aria-label="搜尋結果"><h3 class="hday">找到 ' + hits.length + " 件</h3>" +
    (hits.length ? hits.map(function (t) { return row(t, { when: true, ev: true, cat: true }); }).join("") : '<p class="empty">沒有符合的事，換個字試試。</p>') + "</section>";
}

// ---- search ----
var searchp = document.getElementById("searchp"), qEl = document.getElementById("q");
function renderCatFilter() {
  if (state.cat && !gById("cat", state.cat)) state.cat = "";
  if (state.sev && !gById("ev", state.sev)) state.sev = "";
  function opts(kind, cur, all) {
    return '<option value="">' + all + "</option>" + groupList(kind).map(function (g) { return '<option value="' + g.id + '"' + (String(g.id) === cur ? " selected" : "") + ">" + esc(g.name) + "</option>"; }).join("");
  }
  document.getElementById("srow").innerHTML =
    sel("fEv", "只看哪個事件", opts("ev", state.sev, "全部事件"), !!state.sev, IFOLDER) +
    sel("fCat", "只看哪個分類", opts("cat", state.cat, "全部分類"), !!state.cat, ITAG);
}
// the add box steps aside while searching, so the keyboard only has one field to serve
function openSearch() { state.searching = true; searchp.hidden = false; dockEl.hidden = true; document.getElementById("searchBtn").setAttribute("aria-expanded", "true"); renderCatFilter(); qEl.focus(); render(); }
function closeSearch() { state.searching = false; state.q = ""; state.cat = ""; state.sev = ""; qEl.value = ""; searchp.hidden = true; dockEl.hidden = false; document.getElementById("searchBtn").setAttribute("aria-expanded", "false"); render(); }
qEl.addEventListener("input", function () { state.q = qEl.value.trim(); render(); });
searchp.addEventListener("change", function (e) {
  if (e.target.id === "fCat") { state.cat = e.target.value; renderCatFilter(); render(); }
  if (e.target.id === "fEv") { state.sev = e.target.value; renderCatFilter(); render(); }
});
