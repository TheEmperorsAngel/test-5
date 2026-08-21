/*
 * Riviera Coast Watch service worker.
 *
 * Deliberately conservative: the application shell is cached so the app opens
 * instantly from the home screen, but every /api/ request goes to the network.
 * Live coastal data must never be served from a stale cache without the app
 * knowing about it — freshness is decided server-side and shown in the UI.
 */
const SHELL_CACHE = "rcw-shell-v1";
const SHELL_ASSETS = ["/", "/comando", "/fontes", "/icon.svg", "/icon-192.png", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Live data and radar frames always go to the network.
  if (url.pathname.startsWith("/api/")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && (request.mode === "navigate" || url.pathname.startsWith("/icon"))) {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then(
          (cached) =>
            cached ??
            new Response(
              "<!doctype html><meta charset=utf-8><title>Offline</title><body style=\"font-family:system-ui;padding:2rem\"><h1>Sem conexão</h1><p>O Riviera Coast Watch precisa de rede para buscar dados ao vivo. Tente novamente quando a conexão voltar.</p>",
              { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 },
            ),
        ),
      ),
  );
});
