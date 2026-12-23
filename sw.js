// 인터넷이 되면 항상 최신 파일을 받고(네트워크 우선), 오프라인이면 저장된 파일을 씁니다. 파일을 고치면 VERSION을 올리세요(app.js의 APP_VERSION도 같이).
const VERSION = 'v38';
const CACHE = 'hangulapp-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'fonts/fonts.css', 'app.js', 'data.js', 'sylbox.js', 'syllable.js', 'config.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => { if (res.status === 200) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return res; }) // 200만 저장(404·500 오류와 206 부분 응답은 저장하지 않음)
    .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html').then((h) => h || Response.error()) : Response.error())))); // index.html 대신 주기는 페이지 이동일 때만
});
