// Start-up: first draw, then pick cloud or local storage.
"use strict";

// iOS Safari only shows :active (the tap feedback in styles.css) once the page listens for touches
document.addEventListener("touchstart", function () {}, { passive: true });
render();
if (typeof initTodoFirebase === "function" && typeof todoAuth !== "undefined" && todoAuth) {
  todoAuth.getRedirectResult().catch(function (err) { if (err.code === "auth/credential-already-in-use" && err.credential) offerSwitch(err); });
  initTodoFirebase().then(function (ok) { if (ok) startDb(); else startLocal(); }).catch(startLocal);
} else startLocal();

// 更新小幫手（sw.js）：有網路就抓最新版，沒網路也能打開
if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
  navigator.serviceWorker.register("sw.js").catch(function () {});
}
