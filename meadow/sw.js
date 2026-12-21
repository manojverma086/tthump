/* Meadow Day — offline play.
   Caches the game's own files and the eight bundled animal clips it uses
   (each animal's call made in code is only a fallback, with nothing to fetch).
   Shipped narrator clips are cached the first time they play.
   Family recordings live in IndexedDB, not here, and are never uploaded. */
const CACHE = "meadow-day-v33";
const FILES = [
  "./",
  "./index.html",
  "./meadow.css?v=19",
  "./characters.css?v=5",
  "./top-bar.css?v=2",
  "./js/app.mjs?v=30",
  "../js/sound-wake.mjs?v=1",
  "./js/data.mjs?v=5",
  "./js/logic.mjs?v=14",
  "./js/gate.mjs?v=2",
  "./js/characters.mjs?v=3",
  "./js/scenery.mjs?v=1",
  "./js/visitors.mjs?v=1",
  "./js/happenings.mjs?v=1",
  "./js/hideseek.mjs?v=1",
  "./js/voice-store.mjs",
  "./js/sounds.mjs?v=9",
  "./audio/narrator/manifest.json",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "../sounds/d-dog.mp3",
  "../sounds/c-cat.mp3",
  "../sounds/m-monkey.mp3",
  "../sounds/e-elephant.mp3",
  "./audio/animals/cow.mp3",
  "./audio/animals/crow.mp3",
  "./audio/animals/parrot.mp3",
  "./audio/animals/hen.mp3"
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

// Network first, so a phone always gets the newest game when it is online.
// The cache is only the offline copy: it is refreshed on every good response
// and used when the network fails. (Serving the cache first left phones on an
// older version of the page until the next visit.)
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") cache.put(req, res.clone()).catch(() => {});
          return res;
        })
        .catch(async () => {
          const cached = (await cache.match(req)) || (req.mode === "navigate" ? await cache.match("./") : undefined);
          return cached || Response.error();
        })
    )
  );
});
