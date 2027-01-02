/**
 * RacyFit – Service Worker (PWA offline support)
 * admin.html is always Network-Only (never stale cache).
 */
const CACHE_NAME = 'racyfit-cache-v5';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './config.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isAdminRequest(url) {
  try {
    const u = new URL(url);
    return u.pathname.endsWith('/admin.html') || u.pathname.endsWith('admin.html');
  } catch {
    return String(url).indexOf('admin.html') !== -1;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // admin.html → always network-only (no cache)
  if (isAdminRequest(req.url)) {
    event.respondWith(
      fetch(req).catch(() => new Response('Admin offline', { status: 503, statusText: 'Offline' }))
    );
    return;
  }

  // Navigation → network first, fallback to index
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Assets → cache first
  event.respondWith(
    caches.match(req).then((cached) => {
      return cached || fetch(req).then((response) => {
        if (response.ok && req.url.startsWith(self.location.origin) && !isAdminRequest(req.url)) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return response;
      }).catch(() => cached);
    })
  );
});
