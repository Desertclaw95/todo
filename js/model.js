// In-memory data (tasks, events, cats), UI state, and small lookups on them.
"use strict";

var events = [], cats = [], tasks = [];
// repeating things more than a week away (birthdays, yearly bills) get their own row, so 更之後 keeps only one-off things
var RANGES = [["tomorrow", "明天"], ["soon", "後天起一週"], ["later", "更之後"], ["nodate", "沒有日期"], ["rep", "重複的事"]];
var state = { loading: true, histOpen: {}, hq: "", hev: "", hcat: "", sev: "", view: "date", openRange: null, todayAll: false, lateAll: false, showDoneToday: false, openEv: {}, searching: false, q: "", cat: "",
  sheet: null, snap: null, newKind: null, pickDate: false, confirmDel: null, opener: null,
  // motion bookkeeping: the view rows were last drawn in (Flip only within one), last bar widths, last done counts
  flipKey: null, barPct: {}, doneCnt: null,
  // pinned: tasks just added from the box, shown even when their list is folded (until the view changes or the box folds);
  // evRank: where each event sat last draw, so one just finished stays put until the view is left
  pinned: {}, evRank: {} };
var compose = { open: false, time: null, off: 0, ev: null, cat: null, pri: "mid", newKind: null, pickDate: false, note: "", panel: "", rep: null, days: null, keep: false, lead: 0, more: false };

var HEV_NONE = "_none"; // the record's 事件 filter value for things in no event (real ids never start with _)
function groupList(kind) { return kind === "ev" ? events : cats; }
function word(kind) { return kind === "ev" ? "事件" : "分類"; }
function gById(kind, id) { var a = groupList(kind); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
function gName(kind, id) { var g = gById(kind, id); return g ? g.name : null; }
function byId(id) { for (var i = 0; i < tasks.length; i++) if (tasks[i].id === id) return tasks[i]; return null; }
// how many days early it shows up: a repeating thing keeps it in its rule, a one-off thing on itself
function leadOf(t) { return (t.rep ? t.rep.lead : t.lead) || 0; }
// counted down in today's 快到了 (and so left out of 接下來)
function inSoonBand(t) { var l = leadOf(t); return !t.done && !!l && t.off !== null && t.off > 0 && t.off <= l; }
function isLate(t) { return t.off !== null && t.off < 0; }
function rangeOf(t) { return t.off === null ? "nodate" : t.off < 0 ? "late" : t.off === 0 ? "today" : t.off === 1 ? "tomorrow" : t.off <= 7 ? "soon" : t.rep ? "rep" : "later"; }
function rangeName(k) { if (k === "today") return "今天"; if (k === "late") return "晚了"; for (var i = 0; i < RANGES.length; i++) if (RANGES[i][0] === k) return RANGES[i][1]; return ""; }
function sortTasks(a, b) {
  var ao = a.off === null ? 1e6 : a.off, bo = b.off === null ? 1e6 : b.off;
  var at = a.time || "99", bt = b.time || "99";
  return ao - bo || (at < bt ? -1 : at > bt ? 1 : 0) || PRANK[a.pri] - PRANK[b.pri] || (a.createdAt || "").localeCompare(b.createdAt || "");
}
function makeGroup(kind, name) {
  var list = groupList(kind), found = list.filter(function (g) { return g.name === name; })[0];
  if (!found) { found = { id: newId(), name: name, createdAt: nowISO() }; list.push(found); }
  return found;
}
function sel(id, label, inner, on, icon) {
  return '<span class="selw' + (icon ? " hasicon" : "") + '"><select class="sel' + (on ? " on" : "") + '" id="' + id + '" aria-label="' + label + '">' + inner + "</select>" + SELCHEV + (icon || "") + "</span>";
}
function groupOptions(kind, cur, noneLabel, withNew) {
  return '<option value=""' + (cur === null ? " selected" : "") + ">" + noneLabel + "</option>" +
    groupList(kind).map(function (g) { return '<option value="' + g.id + '"' + (cur === g.id ? " selected" : "") + ">" + esc(g.name) + "</option>"; }).join("") +
    (withNew ? '<option value="__new">＋ 新增' + word(kind) + "…</option>" : "");
}
function dateOptions(off, short) {
  var base = presets();
  if (short) base = base.map(function (p) { return [p[0], p[1].split(" ")[0]]; });
  var known = base.some(function (b) { return b[0] === off; });
  var html = base.map(function (b) { return '<option value="' + b[0] + '"' + (b[0] === off ? " selected" : "") + ">" + b[1] + "</option>"; }).join("");
  if (off !== null && !known) html = '<option value="' + off + '" selected>' + esc(mdw(off) + (off < 0 ? "（晚了）" : "")) + "</option>" + html;
  return html + '<option value="null"' + (off === null ? " selected" : "") + ">不設日期</option>" + '<option value="pick">選其他日期…</option>';
}
function priButtons(cur, attr) {
  return PRI.map(function (p) {
    return '<button type="button" data-' + attr + '="' + p[0] + '" data-v="' + p[0] + '" aria-pressed="' + (cur === p[0]) + '"><i class="ring p-' + p[0] + '"></i>' + p[1] + "</button>";
  }).join("");
}
// the two extra rows under 重複: what happens if a turn is missed, and how early it shows up. p = "e" (edit sheet) or "c" (add box)
function repMoreHTML(keep, lead, p) {
  return '<div class="field"><span class="fl">沒做的話</span><div class="fc"><span class="pri3" role="group" aria-label="沒做的話">' +
      '<button type="button" data-' + p + 'keep="0" aria-pressed="' + !keep + '">過了就算了</button>' +
      '<button type="button" data-' + p + 'keep="1" aria-pressed="' + keep + '">一直提醒</button></span>' +
      '<p class="lab">' + (keep ? "沒勾會留在「晚了」，直到勾掉。適合繳費這類一定要做的事。" : "那天沒勾，隔天就自動排到下一次。適合生日這類日子過了就沒意義的事。") + "</p></div></div>" +
    leadField(lead, p);
}
// 提早看到 on its own row: under 重複's extra settings, or straight under 重複 for a one-off thing
function leadField(lead, p) {
  return '<div class="field"><span class="fl">提早看到</span><div class="fc">' +
      sel(p + "Lead", "提早看到", LEADS.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === (lead || 0) ? " selected" : "") + ">" + l[1] + "</option>"; }).join(""), !!lead, "") +
      (lead ? '<p class="lab">' + (lead === 1 ? "前一天" : "日子前 " + lead + " 天起") + "，會先出現在首頁的「快到了」。</p>" : "") + "</div></div>";
}
// the same two settings folded: one row that says what they are set to, opens with a tap
function repFold(keep, lead, p) {
  return '<button type="button" class="moreset" data-' + p + 'more="1" aria-expanded="false">更多設定<small>沒做的話：' + (keep ? "一直提醒" : "過了就算了") +
    " · 提早看到：" + LEADS.filter(function (l) { return l[0] === (lead || 0); })[0][1] + "</small>" + CHEV + "</button>";
}
function legend() {
  return '<div class="legend"><span><span class="imp">重要</span>藍色標籤，排在最前面</span><span>一般：不另外標</span><span class="lowtxt">不急：字比較淡</span></div>';
}
