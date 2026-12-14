// Saving and loading: Firestore when signed in, this device otherwise; Google sign-in; backup export.
"use strict";

// ---- storage ----
// Firestore (per signed-in user, anonymous or Google) when it is reachable, this device otherwise.
// The screen code just edits tasks / events / cats in memory and re-renders; syncNow() compares every
// item with what was last saved and writes only the differences.
var db = null, usingDb = false, cols = null, saved = { t: {}, ev: {}, cat: {} }, syncT = null, LOCAL_KEY = "todo-journal-v2";
function nowISO() { return new Date().toISOString(); }
function newId() { return cols ? cols.t.doc().id : "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function localDay(iso) { var d = new Date(iso); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function listOf(k) { return k === "t" ? tasks : k === "ev" ? events : cats; }
function setList(k, v) { if (k === "t") tasks = v; else if (k === "ev") events = v; else cats = v; }
function docOf(k, x) {
  if (!x.createdAt) x.createdAt = nowISO();
  if (k !== "t") return { name: x.name.trim(), createdAt: x.createdAt };
  if (x.done && !x.completedAt) x.completedAt = nowISO();
  var d = { text: x.text, note: x.note || "", done: !!x.done, priority: x.pri, dueDate: x.off === null ? null : offToISO(x.off), dueTime: x.off === null ? null : (x.time || null), eventId: x.ev || null, categoryId: x.cat || null,
    createdAt: x.createdAt, completedAt: x.done ? x.completedAt : null,
    repeat: x.off === null ? null : (x.rep || null), spawnId: x.spawn || null };
  if (x.done && x.missed) d.missed = true; // only written when set, so older items are not all rewritten
  if (x.lead && !x.rep && x.off !== null) d.leadDays = x.lead; // 提早看到 of a one-off thing (a repeating one keeps it in repeat.lead)
  return d;
}
function fromDoc(k, id, d, x) {
  x = x || { id: id };
  x.createdAt = d.createdAt || "";
  if (k !== "t") { x.name = d.name || ""; return x; }
  x.text = d.text || ""; x.note = d.note || ""; x.done = !!d.done; x.pri = PRANK[d.priority] !== undefined ? d.priority : "mid";
  x.off = d.dueDate ? isoToOff(d.dueDate) : null; x.time = d.dueDate && d.dueTime ? d.dueTime : null; x.ev = d.eventId || null; x.cat = d.categoryId || null;
  x.rep = d.repeat || null; x.spawn = d.spawnId || null; x.missed = !!(d.done && d.missed); x.lead = d.leadDays || 0;
  x.completedAt = d.completedAt || null; x.doneOff = x.done ? isoToOff(localDay(d.completedAt || d.createdAt || nowISO())) : null;
  return x;
}
function byCreated(a, b) { return (a.createdAt || "").localeCompare(b.createdAt || ""); }
function scheduleSync() { if (state.loading) return; clearTimeout(syncT); syncT = setTimeout(syncNow, 0); }
function syncNow() {
  var writes = [];
  ["ev", "cat", "t"].forEach(function (k) {
    var live = {};
    listOf(k).forEach(function (x) {
      if (k !== "t" && !x.name.trim()) { if (saved[k][x.id]) live[x.id] = true; return; } // a name still being typed waits
      live[x.id] = true;
      var j = JSON.stringify(docOf(k, x));
      if (saved[k][x.id] !== j) { saved[k][x.id] = j; writes.push({ k: k, id: x.id, doc: JSON.parse(j) }); }
    });
    Object.keys(saved[k]).forEach(function (id) { if (!live[id]) { delete saved[k][id]; writes.push({ k: k, id: id, del: true }); } });
  });
  if (!writes.length) return;
  if (!usingDb) { saveLocal(); return; }
  var batch = db.batch();
  writes.forEach(function (w) { if (w.del) batch.delete(cols[w.k].doc(w.id)); else batch.set(cols[w.k].doc(w.id), w.doc); });
  batch.commit().catch(function (err) {
    console.warn("待辦誌 寫入失敗", err);
    writes.forEach(function (w) { if (!w.del) delete saved[w.k][w.id]; }); // try these again on the next change
    toast("沒有存到雲端，請檢查網路");
  });
}
// merge a snapshot into the objects already on screen, so undo closures and open sheets keep working;
// items with unsaved local edits are left alone
function applySnap(k, snap) {
  var have = {}, seen = {}, next = [];
  listOf(k).forEach(function (x) { have[x.id] = x; });
  snap.docs.forEach(function (d) {
    var x = have[d.id];
    seen[d.id] = true;
    var dirty = x && saved[k][d.id] !== JSON.stringify(docOf(k, x));
    if (!dirty) { x = fromDoc(k, d.id, d.data(), x); saved[k][d.id] = JSON.stringify(docOf(k, x)); }
    next.push(x);
  });
  Object.keys(saved[k]).forEach(function (id) { if (!seen[id]) delete saved[k][id]; });
  listOf(k).forEach(function (x) { if (!seen[x.id] && saved[k][x.id] === undefined) next.push(x); }); // made here, not written yet
  if (k !== "t") next.sort(byCreated);
  setList(k, next);
}
function saveLocal() {
  try {
    var out = {};
    ["ev", "cat", "t"].forEach(function (k) { out[k] = listOf(k).filter(function (x) { return k === "t" || x.name.trim(); }).map(function (x) { return [x.id, docOf(k, x)]; }); });
    localStorage.setItem(LOCAL_KEY, JSON.stringify(out));
  } catch (err) { toast("這台裝置存不下了，請先匯出備份"); }
}
function loadLocal() {
  try {
    var raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || "null");
    if (!raw) return;
    ["ev", "cat", "t"].forEach(function (k) {
      var list = (raw[k] || []).map(function (p) { saved[k][p[0]] = JSON.stringify(p[1]); return fromDoc(k, p[0], p[1]); });
      if (k !== "t") list.sort(byCreated);
      setList(k, list);
    });
  } catch (err) { /* start empty */ }
}
function startLocal() { usingDb = false; loadLocal(); state.loading = false; render(); }
function startDb() {
  db = todoDb; usingDb = true;
  var root = db.collection("todoUsers").doc(todoCurrentAuthUid), got = {};
  cols = { t: root.collection("tasks"), ev: root.collection("events"), cat: root.collection("categories") };
  ["ev", "cat", "t"].forEach(function (k) {
    cols[k].onSnapshot(function (snap) {
      applySnap(k, snap); got[k] = true;
      if (got.ev && got.cat && got.t) state.loading = false;
      render();
    }, function (err) {
      console.warn("待辦誌 同步中斷", err);
      if (!usingDb) return;
      usingDb = false; cols = null; state.loading = false; saveLocal(); render();
      toast("雲端同步中斷了，先存在這台裝置");
    });
  });
}
function authUser() { return typeof todoAuth !== "undefined" && todoAuth ? todoAuth.currentUser : null; }
function offerSwitch(err) {
  toast("這個 Google 帳號已經有資料，要切換過去嗎？", function () {
    todoAuth.signInWithCredential(err.credential).then(function () { location.reload(); }).catch(function () { toast("切換沒有成功，請再試一次"); });
  }, false, "切換", 15000);
}
function signIn() {
  var provider = new firebase.auth.GoogleAuthProvider(), u = authUser();
  var p = u && u.isAnonymous ? u.linkWithPopup(provider) : todoAuth.signInWithPopup(provider);
  p.then(function () { location.reload(); }).catch(function (err) {
    console.warn("待辦誌 Google 登入", err);
    if (err.code === "auth/credential-already-in-use" && err.credential) { closeSheet(); offerSwitch(err); }
    else if (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment") {
      if (u && u.isAnonymous) u.linkWithRedirect(provider); else todoAuth.signInWithRedirect(provider);
    } else if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") toast("Google 登入沒有成功，請再試一次");
  });
}
function exportBackup() {
  var out = { exportedAt: nowISO() };
  ["ev", "cat", "t"].forEach(function (k) { out[k === "t" ? "tasks" : k === "ev" ? "events" : "categories"] = listOf(k).map(function (x) { var d = docOf(k, x); d.id = x.id; return d; }); });
  var name = "待辦誌備份-" + offToISO(0) + ".json", blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
  try {
    var file = new File([blob], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: name }).catch(function () {}); return; }
  } catch (err) { /* fall through to a download */ }
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
}
