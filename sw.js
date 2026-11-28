/* T & D House — Service Worker
 * - 앱 껍데기 오프라인 캐시
 * - Web Push 수신 → "💗 ○○님이 사랑해를 보냈어요!" 알림
 * - 알림 클릭 → 앱 열기/포커스
 */
const VERSION = 'td-house-v12';
const CORE = [
  './',
  './index.html',
  './styles.css?v=12',
  './app.js?v=12',
  './config.js?v=12',
  './manifest.json',
  './assets/couple-room.webp',
  './assets/couple-room.jpg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
  './assets/favicon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(CORE))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // CDN 등 외부 요청은 그대로 통과

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  const isImage = /\.(png|jpe?g|webp|svg|ico)$/i.test(url.pathname);

  if (isImage) {
    // 이미지는 용량이 커서 캐시 우선
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // HTML·CSS·JS는 항상 새 버전을 먼저 받아오고, 오프라인일 때만 캐시를 쓴다.
  // (캐시 우선으로 두면 업데이트 직후 옛 화면과 새 화면이 섞인다)
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }
  const sender = data.sender || '태훈';
  const title = data.title || '💗 ' + sender + '님이 사랑해를 보냈어요!';
  const body = data.body || '지금 앱을 열어 마음을 확인해 보세요.';

  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: './assets/icon-192.png',
      badge: './assets/icon-192.png',
      image: './assets/couple-room.jpg',
      vibrate: [120, 60, 120, 60, 200],
      tag: 'td-love',
      renotify: true,
      timestamp: Date.now(),
      data: { url: data.url || './' },
      actions: [{ action: 'open', title: '마음 확인하기' }]
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.indexOf(self.location.origin) === 0 && 'focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
