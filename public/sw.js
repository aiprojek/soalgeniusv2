// Build version disuntikkan otomatis saat build Vite agar setiap rilis memicu pembaruan PWA
const BUILD_VERSION = '__SOALGENIUS_BUILD_VERSION__';
const CACHE_NAME = BUILD_VERSION.startsWith('__')
  ? 'soalgenius-cache-v13-auto-update'
  : `soalgenius-cache-${BUILD_VERSION}`;

// Daftar URL statis aplikasi dasar (App Shell)
const appShellFiles = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
];

const isDevHost = (hostname) =>
  hostname.includes('ais-dev') ||
  hostname === 'localhost' ||
  hostname === '127.0.0.1';

self.addEventListener('message', (event) => {
  if (!event.data) return;

  // Perintah dari UI untuk skip waiting (update SW langsung aktif)
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  // Perintah dari UI untuk pre-cache daftar URL (Unduh library untuk offline)
  if (event.data.type === 'CACHE_URLS') {
    const urls = event.data.urls || [];
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        let cached = 0;
        let failed = 0;
        await Promise.allSettled(
          urls.map(async (url) => {
            try {
              const controller = new AbortController();
              const timer = setTimeout(() => controller.abort(), 10000);
              const response = await fetch(url, {
                cache: 'reload',
                signal: controller.signal,
              });
              clearTimeout(timer);
              if (response.ok || response.type === 'opaque') {
                await cache.put(url, response);
                cached++;
              }
            } catch (err) {
              failed++;
              console.warn(`SW: Gagal cache ${url}:`, err);
            }
          })
        );

        try {
          const clients = await self.clients.matchAll({ includeUncontrolled: true });
          for (const client of clients) {
            client.postMessage({ type: 'CACHE_URLS_DONE', cached, failed });
          }
        } catch (e) {
          // Abaikan jika client tidak dapat dijangkau
        }
      })
    );
  }
});

self.addEventListener('install', (event) => {
  self.skipWaiting();
  if (isDevHost(location.hostname)) {
    return;
  }

  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        appShellFiles.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response.ok || response.type === 'opaque') {
              await cache.put(url, response);
            }
          } catch (err) {
            console.warn(`SW: Gagal pre-cache ${url}:`, err);
          }
        })
      );
    })
  );
});

self.addEventListener('activate', (event) => {
  const isDevEnvironment = isDevHost(location.hostname);
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((cacheName) => {
            if (isDevEnvironment || cacheName !== CACHE_NAME) {
              return caches.delete(cacheName);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
      .then(async () => {
        if (isDevEnvironment) return;
        const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of clients) {
          client.postMessage({
            type: 'SW_UPDATED',
            version: BUILD_VERSION,
            cacheName: CACHE_NAME,
          });
        }
      })
  );
});

self.addEventListener('fetch', (event) => {
  // Hanya tangani GET request (PROPFIND/PUT/POST untuk WebDAV/Cloudflare/Dropbox tidak disentuh)
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Jangan tangani sama sekali jika di lingkungan development / preview container
  if (isDevHost(url.hostname)) {
    return;
  }

  // Lewati request lintas origin (WebDAV, Cloudflare Workers R2+D1, Dropbox, AI APIs, dll)
  const isGoogleFont =
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !isGoogleFont) {
    return;
  }

  // Lewati modul Vite, API lokal, version.json, dan berkas kode sumber TypeScript
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.endsWith('/version.json') ||
    url.pathname === '/version.json' ||
    url.pathname.endsWith('.ts') ||
    url.pathname.endsWith('.tsx') ||
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@fs/') ||
    url.pathname.includes('/@id/') ||
    url.searchParams.has('import') ||
    url.searchParams.has('t')
  ) {
    return;
  }

  // Khusus Navigation Request atau fetch langsung ke index.html / root: Network-First agar selalu update
  const isHtmlShellRequest =
    event.request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/');

  if (isHtmlShellRequest) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request, { cache: 'no-cache' });
          if (networkResponse && networkResponse.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(event.request, networkResponse.clone()).catch(() => {});
            cache.put('./index.html', networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch (err) {
          const cache = await caches.open(CACHE_NAME);
          const cachedMatch =
            (await cache.match(event.request, { ignoreSearch: true })) ||
            (await cache.match('./index.html')) ||
            (await cache.match('/index.html')) ||
            (await cache.match('./')) ||
            (await cache.match('/'));

          if (cachedMatch) {
            return cachedMatch;
          }

          return new Response(
            '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Offline - SoalGenius</title></head><body style="font-family:sans-serif;text-align:center;padding:40px;"><h2>Sedang Offline</h2><p>Aplikasi belum memiliki cache offline. Buka aplikasi satu kali saat terhubung ke internet untuk menyimpan modul offline.</p></body></html>',
            {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
          );
        }
      })()
    );
    return;
  }

  // Untuk aset statis (JS/CSS hash, fonts, icon): Cache-First dengan revalidasi aman
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const isSameOrigin = url.origin === self.location.origin;
      const cachedResponse = await cache.match(event.request, { ignoreSearch: isSameOrigin });

      if (cachedResponse) {
        // Revalidasi ringan untuk manifest/icon tanpa menghalangi kecepatan offline
        if (url.pathname.endsWith('manifest.json') || url.pathname.endsWith('icon.svg')) {
          fetch(event.request, { cache: 'no-cache' })
            .then((networkResponse) => {
              if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
                cache.put(event.request, networkResponse.clone()).catch(() => {});
              }
            })
            .catch(() => {});
        }
        return cachedResponse;
      }

      try {
        const networkResponse = await fetch(event.request);
        if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
          cache.put(event.request, networkResponse.clone()).catch(() => {});
        }
        return networkResponse;
      } catch (err) {
        return new Response('Offline — Resource not cached', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/plain' },
        });
      }
    })()
  );
});
