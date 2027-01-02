/* 생일픽(BirthdayPick) Service Worker
 * 범위: /Kim12/birthday/  (이 파일이 놓인 폴더가 곧 기본 scope)
 * - 화면(HTML)은 네트워크 우선 → 새 배포가 바로 반영되고, 오프라인이면 캐시로 표시
 * - 아이콘·매니페스트는 캐시 우선 + 뒤에서 갱신
 * - 다른 출처(폰트 CDN, 폼 전송 등) 요청은 건드리지 않는다.
 */
const CACHE = 'birthdaypick-shell-v16';
const SCOPE = '/Kim12/birthday/';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('birthdaypick-') && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(SCOPE)) return;

  const accept = req.headers.get('accept') || '';
  const isHTML = req.mode === 'navigate' || accept.includes('text/html');

  if (isHTML) {
    // 네트워크 우선: 최신 HTML을 받아 캐시에 덮어쓰고, 실패하면 캐시로 폴백
    // (하위 페이지 /map/ 등은 홈 캐시 키(SCOPE)를 덮어쓰지 않고 네트워크 응답만 돌려준다)
    const isMain = url.pathname === SCOPE || url.pathname === SCOPE + 'index.html';
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok && isMain) {
          const cache = await caches.open(CACHE);
          await cache.put(SCOPE, res.clone());
        }
        return res;
      } catch (e) {
        const hit = (await caches.match(SCOPE)) || (await caches.match('./index.html'));
        return hit || new Response('<h1>오프라인</h1><p>인터넷에 연결되면 다시 열려요.</p>', {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // 정적 자산: 캐시 우선, 없으면 네트워크 → 받으면 캐시에 저장
  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) {
      // 뒤에서 조용히 최신 파일로 갱신
      fetch(req).then(async (res) => {
        if (res && res.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(req, res.clone());
        }
      }).catch(() => {});
      return hit;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(req, res.clone());
      }
      return res;
    } catch (e) {
      return new Response('', { status: 504 });
    }
  })());
});
