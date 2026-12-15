/* Meadow Day — offline play.
   Caches the game's own files and the four bundled animal clips it uses.
   Shipped narrator clips are cached the first time they play.
   Family recordings live in IndexedDB, not here, and are never uploaded. */
const CACHE = "meadow-day-v8";
const FILES = [
  "./",
  "./index.html",
  "./meadow.css?v=3",
  "./characters.css?v=2",
  "./js/app.mjs?v=8",
  "./js/data.mjs",
  "./js/logic.mjs?v=4",
  "./js/characters.mjs?v=2",
  "./js/voice-store.mjs",
  "./js/sounds.mjs?v=1",
  "./audio/narrator/manifest.json",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "../sounds/d-dog.mp3",
  "../sounds/c-cat.mp3",
  "../sounds/m-monkey.mp3",
  "../sounds/e-elephant.mp3"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("meadow-day-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Serve from cache straight away, refresh the cache in the background.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const fresh = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || fresh;
    })
  );
});
