// 待辦誌 Firebase 初始化：匿名登入 + Firestore。
// 需要在 index.html 之前載入 Firebase compat SDK 和 firebase-config.js。
let todoDb = null;
let todoAuth = null;
let todoFirebaseReady = false;
let todoCurrentAuthUid = null;

try {
  if (typeof firebase === "undefined") throw new Error("Firebase SDK 未載入");
  const todoApp = firebase.initializeApp(firebaseConfig, "todo-journal");
  todoDb = todoApp.firestore();
  todoAuth = todoApp.auth();
  // 開啟本機快取：離線時也能讀、離線改的內容會留在裝置上，連線後自動補傳。
  // 失敗（例如多分頁衝突、瀏覽器不支援）時不影響使用，只是沒有離線快取。
  todoDb.enablePersistence({ synchronizeTabs: true }).catch(function (err) {
    console.warn("待辦誌 離線快取未啟用", err && err.code);
  });
} catch (error) {
  console.warn("待辦誌 Firebase 初始化失敗，改用本機儲存", error);
}

async function initTodoFirebase() {
  if (!todoAuth || !todoDb) return false;
  try {
    await todoAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    // 先等瀏覽器把上次的登入狀態還原完，再決定要不要建新的匿名帳號，避免誤換成空帳號。
    await new Promise(function (resolve) {
      var off = todoAuth.onAuthStateChanged(function () { off(); resolve(); });
    });
    if (!todoAuth.currentUser) await todoAuth.signInAnonymously();
    todoCurrentAuthUid = todoAuth.currentUser && todoAuth.currentUser.uid;
    todoFirebaseReady = Boolean(todoCurrentAuthUid);
  } catch (error) {
    todoFirebaseReady = false;
    console.warn("待辦誌 Firebase 匿名登入失敗，改用本機儲存", error);
  }
  return todoFirebaseReady;
}
