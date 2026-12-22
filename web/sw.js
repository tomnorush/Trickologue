// Keeps the whole app on the phone, so it opens with no connection.
// tools/build.mjs fills in the version and the file list.
const PREFIX = "trickologue-";
const CACHE = PREFIX + "__VERSION__";
const FILES = __FILES__;

self.addEventListener("install", (event) => {
  // "reload" skips the browser's HTTP cache, so a new version never stores an old file.
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  // Other sites can share this address (github.io), so only our own old versions go.
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Stored copy first: instant, and the same with or without signal. The browser checks
// for a new version of this file in the background; it shows the next time the app opens.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(request.mode === "navigate" ? "./" : request, { ignoreSearch: true }))
      .then((hit) => hit || fetch(request))
  );
});
