// Guarda la app entera en el dispositivo para que se abra sin conexión. Los mapas y las rutas van aparte, en la base de datos.
const VERSION = "__VERSION__";
const FILES = __FILES__;
const PREFIX = "rutas-montana-";
const INDEX = new URL("index.html", self.registration.scope).href;
const WAIT_MS = 4000;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(PREFIX + VERSION).then((c) => c.addAll(FILES.map((f) => new Request(new URL(f, self.registration.scope), { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      // La versión anterior se conserva: una pestaña abierta puede necesitar todavía sus archivos.
      const old = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== PREFIX + VERSION);
      await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

async function page(request) {
  const saved = () => caches.open(PREFIX + VERSION).then((c) => c.match(INDEX));
  const timer = new Promise((resolve) => setTimeout(resolve, WAIT_MS));
  // La dirección de cada pantalla no existe como archivo: siempre se pide la página principal.
  const online = fetch(INDEX, { cache: "no-cache", signal: request.signal }).then((r) => (r.ok ? r : undefined)).catch(() => undefined);
  return (await Promise.race([online, timer])) ?? (await saved()) ?? (await online) ?? Response.error();
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === "navigate") e.respondWith(page(request));
  else e.respondWith(caches.match(request, { ignoreSearch: true }).then((r) => r ?? fetch(request)));
});
