// 待辦誌：更新小幫手（service worker）。
// 有網路：每次都抓最新的檔案（略過瀏覽器的暫存），所以 push 完一打開就是新版。
// 沒網路：拿上次存在手機裡的那份，App 照樣打得開（資料本身由 Firebase 的離線快取處理）。
// 改了 App 檔案要上線時，把版本號加一，舊的那份才會清掉。
const CACHE = 'todo-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './styles.css', './splash.css',
  './firebase-config.js', './firebase-init.js',
  './js/util.js', './js/model.js', './js/store.js', './js/views.js', './js/dock.js',
  './js/sheets.js', './js/actions.js', './js/events.js', './js/main.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Firebase、GSAP 程式和字型：網址裡有版本號、內容不會變，存一份，沒網路也能打開
  const fixed = url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com'
    || url.origin === 'https://cdnjs.cloudflare.com'
    || (url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/'));
  if (req.method === 'GET' && fixed) {
    e.respondWith(caches.open(CACHE).then(async c => (await c.match(req)) ||
      fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; })));
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // 自己的檔案：先上網抓最新的，抓不到才用存著的
  e.respondWith(caches.open(CACHE).then(c =>
    fetch(req, { cache: 'no-cache' })
      .then(res => { if (res.ok) c.put(req, res.clone()); return res; })
      .catch(() => c.match(req, { ignoreSearch: true }).then(hit => hit || Response.error()))));
});
