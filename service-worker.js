// Service Worker für Wetter Gelsenkirchen PWA
// Strategie:
//   - App-Shell (HTML, Manifest, Icons): cache-first
//   - API-Calls (open-meteo): bewusst NICHT vom SW gecached.
//     Caching der Wetterdaten übernimmt die App via localStorage,
//     damit wir den Zeitstempel kontrollieren und "veraltete" Daten markieren können.

const CACHE_VERSION = 'v1';
const CACHE_NAME = `wetter-ge-${CACHE_VERSION}`;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './icon-180.png'
];

// Install: App-Shell in Cache laden
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

// Activate: alte Caches aufräumen
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// Fetch: API-Calls durchreichen, Rest cache-first
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // API-Calls niemals abfangen – App handhabt Caching selbst
  if (url.hostname.includes('open-meteo.com')) {
    return;
  }

  // Nur GET-Requests cachen
  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        // Erfolgreiche Responses dem Cache hinzufügen (z. B. nachgeladene Ressourcen)
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => cached);
    })
  );
});
