const CACHE_NAME = 'sonarsync-v2.1';
const COVER_CACHE_NAME = 'sonarsync-covers-http-v1';
const MAX_CACHED_COVERS = 260;

const ASSETS = [
  './',
  './index.html',
  './404.html',
  './logo-icon.svg',
  './icon-192.png',
  './icon-512.png',
  './manifest.json',
  './mp3-worker.js',
  'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js'
];

const COVER_CDN_HOSTS = [
  'i.scdn.co',
  'mosaic.scdn.co',
  'e-cdns-images.dzcdn.net',
  'cdns-images.dzcdn.net',
  'is1-ssl.mzstatic.com',
  'is2-ssl.mzstatic.com',
  'is3-ssl.mzstatic.com',
  'is4-ssl.mzstatic.com',
  'is5-ssl.mzstatic.com'
];

async function trimCoverCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length > MAX_CACHED_COVERS) {
      const excess = keys.length - MAX_CACHED_COVERS;
      for (let i = 0; i < excess; i++) {
        await cache.delete(keys[i]);
      }
    }
  } catch {}
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== COVER_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if (
    url.hostname === '127.0.0.1' ||
    url.hostname === 'localhost' ||
    url.pathname.includes('/api/') ||
    url.hostname.includes('youtube.com')
  ) {
    return;
  }

  // Fast Cache-First for music cover thumbnails (Spotify / Deezer / Apple CDN)
  // Serves already-seen covers in <2ms without blocking song/playlist rendering or touching IndexedDB!
  const isCoverCdn =
    COVER_CDN_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith('.spotifycdn.com'));

  if (isCoverCdn) {
    event.respondWith(
      caches.open(COVER_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const netRes = await fetch(event.request);
          if (netRes && (netRes.ok || netRes.type === 'opaque')) {
            cache.put(event.request, netRes.clone()).then(() => trimCoverCache(cache)).catch(() => {});
          }
          return netRes;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
