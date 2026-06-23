// sw.js — minimal service worker: cache shell, network-first for model + remote.
// User images and IndexedDB stay where they are — we don't touch them.

const CACHE = 'wardrobe-shell-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './src/styles.css',
  './src/main.js',
  './src/db.js',
  './src/ai.js',
  './src/color.js',
  './src/urlImport.js',
  './src/outfits.js',
  './src/ui/wardrobe.js',
  './src/ui/addItem.js',
  './src/ui/itemDetail.js',
  './src/ui/suggestions.js',
  './src/ui/outfitsList.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Same-origin: cache-first with background update.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(cached => {
        const network = fetch(req).then(res => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE).then(c => c.put(req, clone)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // Cross-origin (HF model files, etc.): network-first, fall back to cache if offline.
  event.respondWith(
    fetch(req).then(res => {
      if (res && res.ok && (url.host.endsWith('huggingface.co') || url.host.endsWith('cdn-lfs.huggingface.co'))) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(req, clone)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req))
  );
});
