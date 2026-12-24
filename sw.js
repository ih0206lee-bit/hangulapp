// 인터넷이 되면 항상 최신 파일을 받고(네트워크 우선), 오프라인이면 저장된 파일을 씁니다. 파일을 고치면 VERSION을 올리세요(app.js의 APP_VERSION도 같이).
const VERSION = 'v40';
const CACHE = 'hangulapp-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'fonts/fonts.css', 'app.js', 'data.js', 'sylbox.js', 'syllable.js', 'config.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
// 용사 게임(yongsa/)이 오프라인에서 켜지는 데 필요한 파일: 화면·코드·데이터와 기본 테마(themes/index.json의 첫 테마 fantasy, 그림은 작은 SVG).
// 다른 테마는 한 번 온라인에서 고르면 그때 저장됩니다. 여기 적은 파일이 하나라도 없으면 설치가 실패하니, 파일 이름을 바꾸면 이 목록도 고치세요.
const YONGSA = ['index.html', 'css/base.css', 'js/theme.js', 'js/quiz.js', 'js/sfx.js', 'js/render.js', 'js/game.js', 'js/app.js',
  'data/game.json', 'data/cards.json', 'data/quiz/kid6.json', 'data/quiz/kid10.json', 'themes/index.json', 'themes/fantasy/theme.json', 'themes/fantasy/theme.css',
  ...['hero_archer', 'hero_healer', 'hero_mage', 'hero_warrior', 'mon_bat', 'mon_dragon', 'mon_rock', 'mon_rock_giant', 'mon_skel', 'mon_skel_king', 'mon_witch', 'mon_wolf', 'mon_wolf_boss'].map((n) => `themes/fantasy/art/${n}.svg`)
].map((f) => 'yongsa/' + f);
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.concat(YONGSA))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => { if (res.status === 200) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return res; }) // 200만 저장(404·500 오류와 206 부분 응답은 저장하지 않음)
    .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? fallbackPage(req.url) : Response.error())))); // index.html 대신 주기는 페이지 이동일 때만
});
// 오프라인 페이지 이동 대신 줄 화면: yongsa/ 아래면 용사 게임의 index.html(한글 앱 화면을 주면 상대 경로가 깨짐), 그 밖이면 한글 앱 index.html
function fallbackPage(url) {
  const p = new URL(url).pathname, base = new URL(self.registration.scope).pathname, ys = base + 'yongsa';
  if (p === ys) return Response.redirect(new URL(ys + '/', url).href, 302); // 끝 / 가 없으면 상대 경로가 깨지니 yongsa/ 로 보냄
  const page = p.startsWith(ys + '/') ? 'yongsa/index.html' : 'index.html';
  return caches.match(page).then((h) => h || Response.error());
}
