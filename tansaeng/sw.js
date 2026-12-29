/* 탄생픽(TANSAENGPICK) Service Worker
 * 범위: /Kim12/tansaeng/  (이 파일이 놓인 폴더가 기본 scope)
 * - 화면(HTML)은 네트워크 우선 → 새 배포가 바로 반영, 오프라인이면 캐시로 표시
 * - 아이콘·선물 사진·매니페스트는 캐시 우선 + 뒤에서 갱신
 * - 다른 출처(폰트 CDN, 쿠팡 링크) 요청은 건드리지 않는다.
 */
const CACHE = 'tansaengpick-shell-v2';
const SCOPE = '/Kim12/tansaeng/';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './gifts/g01.webp',
  './gifts/g02.webp',
  './gifts/g03.webp',
  './gifts/g04.webp',
  './gifts/g05.webp',
  './gifts/g06.webp',
  './gifts/g07.webp',
  './gifts/g08.webp',
  './gifts/g09.webp',
  './gifts/g10.webp',
  './gifts/g11.webp',
  './gifts/g12.webp'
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
          .filter((key) => key.startsWith('tansaengpick-') && key !== CACHE)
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
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok) {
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

  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) {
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
