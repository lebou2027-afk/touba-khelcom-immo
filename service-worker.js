/* TOUBA KHELCOM IMMO — service worker
   Stratégie : le réseau d'abord (le visiteur voit toujours la dernière version),
   la copie gardée en mémoire ne sert qu'en cas de coupure ou de connexion très lente.
   Pour forcer une mise à jour chez tous les visiteurs, changez le numéro ci-dessous. */
const VERSION = "v2";
const CACHE = "tki-" + VERSION;
const PRECACHE = ["./", "./index.html", "./manifest.json"];
const TIMEOUT_MS = 5000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // On ne touche ni aux sites externes ni à l'API (mot de passe, données, images en ligne)
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(networkFirst(req));
});

function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    fetch(req, { cache: "no-cache" }).then(
      (res) => { clearTimeout(timer); resolve(res); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetchWithTimeout(req, TIMEOUT_MS);
    if (res && res.status === 200) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit =
      (await cache.match(req, { ignoreSearch: true })) ||
      (req.mode === "navigate" ? await cache.match("./index.html") : undefined);
    if (hit) return hit;
    throw err;
  }
}
