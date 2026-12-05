// Offline support for the installed CV Builder app.
//
// The build fills in VERSION and the file lists below. On install every file of the app is
// stored on the device, so the app opens and works without internet. The text-recognition
// (OCR) files are larger and are stored separately, in the background, when the app asks
// (see main.tsx), so installing stays quick.
//
// A new version is installed in the background and waits; the app shows "Update ready" and
// switches when the user agrees, so an update never interrupts their work.
const VERSION = 'dev';
const APP_FILES = [];
const OCR_FILES = [];

const PREFIX = 'cv-studio-';
const APP_CACHE = `${PREFIX}app-${VERSION}`;
// OCR files have their version in their content, not in their names; one cache is enough.
const OCR_CACHE = `${PREFIX}ocr-v1`;
const scoped = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(APP_FILES.map(scoped)))
      .then(async () => {
        // The very first install has nothing to interrupt, so it takes over straight away.
        const clients = await self.clients.matchAll({ type: 'window' });
        if (!clients.length) await self.skipWaiting();
      }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        // Only this app's old versions: other apps on the same site keep their caches.
        Promise.all(
          keys
            .filter((key) => key.startsWith(`${PREFIX}app-`) && key !== APP_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheOcr() {
  const cache = await caches.open(OCR_CACHE);
  for (const path of OCR_FILES) {
    const url = scoped(path);
    if (await cache.match(url)) continue;
    const response = await fetch(url);
    if (response.ok) await cache.put(url, response);
  }
}

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'CACHE_OCR') event.waitUntil(cacheOcr().catch(() => undefined));
  if (event.data?.type === 'OCR_STATUS')
    event.waitUntil(
      caches.open(OCR_CACHE).then(async (cache) => {
        const ready = (await Promise.all(OCR_FILES.map((path) => cache.match(scoped(path))))).every(Boolean);
        event.source?.postMessage({ type: 'OCR_STATUS', ready: ready || OCR_FILES.length === 0 });
      }),
    );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Pages: the network first so a new version is seen, the stored app when offline.
    event.respondWith(
      fetch(request).catch(
        async () =>
          (await caches.match(scoped('./'), { ignoreVary: true })) ||
          (await caches.match(scoped('index.html'), { ignoreVary: true })),
      ),
    );
    return;
  }
  // Everything else: from the device first, so the app is fast and works offline.
  event.respondWith(
    // ignoreVary: module scripts are requested with an Origin header the stored copy was not,
    // and a "Vary: Origin" response would otherwise never match, breaking the app offline.
    caches.match(request, { ignoreSearch: true, ignoreVary: true }).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && response.type === 'basic' && url.pathname.includes('/ocr/')) {
            const copy = response.clone();
            caches.open(OCR_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
