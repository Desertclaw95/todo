// Constants, icons, date helpers and the repeat rules (no state, no DOM).
"use strict";

var WD = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"], DAY = 86400000;
var T0 = new Date(); T0.setHours(12, 0, 0, 0);
var NEXT_MON = ((8 - T0.getDay()) % 7) || 7;
// the day offset of this week's Monday (0 on a Monday, -6 on a Sunday)
function weekStartOff() { return -((T0.getDay() + 6) % 7); }
var PRI = [["low", "不急"], ["mid", "一般"], ["high", "重要"]], PRANK = { high: 0, mid: 1, low: 2 };
var TODAY_MAX = 5, LATE_MAX = 2, EV_PEEK = 3;
var SAT = (6 - T0.getDay() + 7) % 7;
var REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
function presets() {
  var p = [[0, "今天"], [1, "明天"], [2, "後天 " + mdw(2)]];
  if (NEXT_MON > 2) p.push([NEXT_MON, "下週一 " + mdw(NEXT_MON).split(" ")[0]]);
  return p;
}
function laterOptions() {
  return presets().filter(function (p) { return p[0] > 0; }).map(function (p) { return '<option value="' + p[0] + '">' + p[1] + "</option>"; }).join("") +
    '<option value="pick">選其他日期…</option>';
}
var CHEV = '<svg class="chev" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var SELCHEV = '<svg class="chv" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var TICK = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var PLUS = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
var XS = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
var ISEARCH = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
var ICAL = '<svg class="lead" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
var IFOLDER = '<svg class="lead" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1.75 4.25c0-.83.67-1.5 1.5-1.5h3.1l1.5 1.75h4.9c.83 0 1.5.67 1.5 1.5v6.25c0 .83-.67 1.5-1.5 1.5h-9.5c-.83 0-1.5-.67-1.5-1.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
var IBANG = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 2.5v7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="8" cy="13" r="1.4" fill="currentColor"/></svg>';
var ICLOCK = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8h2.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// where the time wheel starts: today -> the next half hour, any other day -> 09:00
function defaultTime(off) {
  if (off !== 0 && off !== null) return "09:00";
  var d = new Date(), m = d.getHours() * 60 + d.getMinutes(), n = Math.min(Math.ceil((m + 1) / 30) * 30, 23 * 60 + 30);
  return pad(Math.floor(n / 60)) + ":" + pad(n % 60);
}
function whenText(t) { return farLabel(t.off) + (t.time ? " " + t.time : ""); }
var INOTE = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="2.75" y="2" width="10.5" height="12" rx="1.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 5.75h5M5.5 8.25h5M5.5 10.75h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
var ITAG = '<svg class="lead" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 2.5h5.6l6.4 6.4-5.1 5.1L2.5 7.6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="5.3" cy="5.6" r="1.1" fill="currentColor"/></svg>';

var IREP = '<svg class="lead" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13 7a5 5 0 0 0-9-2.5M3 9a5 5 0 0 0 9 2.5M3.5 2v3h3M12.5 14v-3h-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var IFOLDS = IFOLDER.replace(' class="lead"', "").replace('width="16" height="16"', 'width="13" height="13"');
var ITAGS =ITAG.replace(' class="lead"', "").replace('width="16" height="16"', 'width="13" height="13"');
var IREPS =IREP.replace(' class="lead"', "").replace('width="16" height="16"', 'width="13" height="13"');
var REP_TYPES = [["", "不重複"], ["daily", "每天"], ["weekly", "每週"], ["monthly", "每月"], ["yearly", "每年"]];
var WD1 = ["日", "一", "二", "三", "四", "五", "六"];

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function pad(n) { return (n < 10 ? "0" : "") + n; }
function mdw(off) { var d = new Date(T0.getTime() + off * DAY); return (d.getMonth() + 1) + "/" + d.getDate() + " " + WD[d.getDay()]; }
// ---- repeating tasks: finishing one makes the next one; nothing is generated ahead of time ----
function dateAt(off) { return new Date(T0.getTime() + off * DAY); }
function monthLast(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }
function makeRep(type, off) {
  if (!type || off === null) return null;
  var o = dateAt(off);
  if (type === "weekly") return { type: type, days: [o.getDay()] };
  if (type === "monthly") return { type: type, dom: o.getDate() };
  if (type === "yearly") return { type: type, dom: o.getDate(), mon: o.getMonth() };
  return { type: type };
}
// 沒做的話 (keep: true = 一直提醒, absent = 過了就算了) and 提早看到 (lead: days) ride along when the repeat is rebuilt
var LEADS = [[0, "不用"], [1, "前一天"], [3, "3 天前"], [7, "一週前"], [30, "一個月前"]];
function carryRep(rep, old) {
  if (rep && old) { if (old.keep) rep.keep = true; if (old.lead) rep.lead = old.lead; }
  return rep;
}
// a copy with one option changed (the same rep object can be shared with the finished one before it)
function repWith(rep, key, val) {
  var r = {}; Object.keys(rep).forEach(function (k) { r[k] = rep[k]; });
  if (val) r[key] = val; else delete r[key];
  return r;
}
// the next date after the task's own date.
// finishing it (inclToday false): also after today, since today counts as done.
// skipping it or missing it (inclToday true): today or later, so today's turn is not lost.
function nextOff(t, inclToday) {
  var r = t.rep; if (!r || t.off === null) return null;
  var base = inclToday ? Math.max(t.off, -1) : Math.max(t.off, 0), o = dateAt(t.off), dom = r.dom || o.getDate(), mon = r.mon !== undefined ? r.mon : o.getMonth();
  var days = r.days && r.days.length ? r.days : [o.getDay()];
  for (var k = 1; k <= 1500; k++) {
    var d = dateAt(base + k), ok = false;
    if (r.type === "daily") ok = true;
    else if (r.type === "weekly") ok = days.indexOf(d.getDay()) >= 0;
    else if (r.type === "monthly") ok = d.getDate() === Math.min(dom, monthLast(d));
    else if (r.type === "yearly") ok = d.getMonth() === mon && d.getDate() === Math.min(dom, monthLast(d));
    if (ok) return base + k;
  }
  return null;
}
function repLabel(r) {
  if (!r) return "";
  if (r.type === "daily") return "每天";
  if (r.type === "monthly") return "每月";
  if (r.type === "yearly") return "每年";
  var ds = (r.days || []).slice().sort(function (a, b) { return a - b; });
  return ds.length === 7 ? "每天" : "每週" + ds.map(function (n) { return WD1[n]; }).join("、");
}
// the rule spelled out, for questions like 「這是每月 10 號的事」
function ruleText(r) {
  if (r.type === "monthly" && r.dom) return "每月 " + r.dom + " 號";
  if (r.type === "yearly" && r.dom) return "每年 " + (r.mon + 1) + "/" + r.dom;
  return repLabel(r);
}
// does this day fall on the rule (so moving there changes nothing about the rule)
function fitsRep(r, off) {
  var d = dateAt(off);
  if (r.type === "weekly") return (r.days || []).indexOf(d.getDay()) >= 0;
  if (r.type !== "monthly" && r.type !== "yearly") return true;
  if (!r.dom) return true;
  var ok = d.getDate() === Math.min(r.dom, monthLast(d));
  return r.type === "monthly" ? ok : ok && d.getMonth() === r.mon;
}
// 以後都改: the rule follows the new day. a weekly one swaps the old weekday for the new one (週一、四 -> 週三、四)
function repMovedTo(t, off) {
  var r = t.rep, nr;
  if (r.type === "weekly") {
    var from = dateAt(t.off).getDay(), to = dateAt(off).getDay();
    var ds = (r.days || []).filter(function (x) { return x !== from; });
    if (ds.indexOf(to) < 0) ds.push(to);
    nr = { type: "weekly", days: ds.sort(function (a, b) { return a - b; }) };
  } else nr = makeRep(r.type, off);
  return carryRep(nr, r);
}
function repOptions(rep) {
  // the chosen one reads as its rule (每月 16 號), the same words as on the task's row
  return REP_TYPES.map(function (p) { var on = (rep ? rep.type : "") === p[0]; return '<option value="' + p[0] + '"' + (on ? " selected" : "") + ">" + (on && rep ? ruleText(rep) : p[1]) + "</option>"; }).join("");
}
function dayLabel(off) { return off === 0 ? "今天" : off === -1 ? "昨天" : off === 1 ? "明天" : mdw(off); }
// like dayLabel, with the year when it is not this year
// a date label with the space Chinese text wants before a number and not before 今天 / 明天
function sp(label) { return (/^\d/.test(label) ? " " : "") + label; }
function farLabel(off) { var d = dateAt(off); return d.getFullYear() !== T0.getFullYear() ? d.getFullYear() + "/" + mdw(off) : dayLabel(off); }
// the same next task gets the same id on every device, so two devices never make two of it
function repId(id, off) {
  var s = id + "|" + offToISO(off), a = 5381, b = 52711;
  for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = ((a * 33) ^ c) | 0; b = ((b * 31) ^ c) | 0; }
  return "r" + (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
function offToISO(off) { var d = new Date(T0.getTime() + off * DAY); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function isoToOff(v) { var p = v.split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2], 12); return Math.round((d.getTime() - T0.getTime()) / DAY); }
