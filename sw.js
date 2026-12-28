// Guarda la app entera en el dispositivo para que se abra sin conexión. Los mapas y las rutas van aparte, en la base de datos.
const VERSION = "2acd10bb8707";
const FILES = ["_expo/static/css/maplibre-gl-90d51bd70f53ed1d5a5bfb040c9ed3ca.css","_expo/static/css/native-tabs.module-78b0f59737571f455720970791a36bdd.css","_expo/static/js/web/[id]-b02cce93294ac31ce1eb2a8ea1c07cd2.js","_expo/static/js/web/[id]-e023b65a6b61d341b7730b63cfe600d9.js","_expo/static/js/web/__common-7fcdfa8eaecc89cb53a503b57234fc94.js","_expo/static/js/web/__expo-metro-runtime-6e3724ee93cf01d4fc4eda69f1d718fc.js","_expo/static/js/web/_layout-1efdf1644b9fa97ea4438e7e715a0795.js","_expo/static/js/web/_layout-9d0be9f256f31ff358d301f38213013b.js","_expo/static/js/web/_layout-fa8377358b30675ea0398d5332451ae1.js","_expo/static/js/web/ajustes-1a9bb3c5814b3626cb4a7ca6056e4aac.js","_expo/static/js/web/buscar-c85a277b856537af36489bd931723f81.js","_expo/static/js/web/gpx-2c25dd94d036c0786d0751684cb1b85d.js","_expo/static/js/web/importar-4570efb12f4288a4c49fbe209a4a93e9.js","_expo/static/js/web/index-4fcfcf8a8cf357570f2ec2b096fb8996.js","_expo/static/js/web/index-da383852f39c703deaf4435a9787ade6.js","_expo/static/js/web/navegar-a5ac169ec4e0d6f92de8bf851711631f.js","_expo/static/js/web/rutas-19592572957f228c439c6726a86693a2.js","assets/assets/pins/agua.a4f46125d3187dadf2b4ea434164231d.png","assets/assets/pins/agua.a4f46125d3187dadf2b4ea434164231d@2x.png","assets/assets/pins/agua.a4f46125d3187dadf2b4ea434164231d@3x.png","assets/assets/pins/cima.8cc545f9cb5666788c92f96c8a80f5c0.png","assets/assets/pins/cima.8cc545f9cb5666788c92f96c8a80f5c0@2x.png","assets/assets/pins/cima.8cc545f9cb5666788c92f96c8a80f5c0@3x.png","assets/assets/pins/marca.827da5e64272b7d6c3f6ce88dfb712dd.png","assets/assets/pins/marca.827da5e64272b7d6c3f6ce88dfb712dd@2x.png","assets/assets/pins/marca.827da5e64272b7d6c3f6ce88dfb712dd@3x.png","assets/assets/pins/mirador.a47a4c65d427b71444b9678c84ef44fb.png","assets/assets/pins/mirador.a47a4c65d427b71444b9678c84ef44fb@2x.png","assets/assets/pins/mirador.a47a4c65d427b71444b9678c84ef44fb@3x.png","assets/assets/pins/refugio.7527d46fadb11b99602ab30688ddb62a.png","assets/assets/pins/refugio.7527d46fadb11b99602ab30688ddb62a@2x.png","assets/assets/pins/refugio.7527d46fadb11b99602ab30688ddb62a@3x.png","assets/node_modules/expo-router/assets/arrow_down.017bc6ba3fc25503e5eb5e53826d48a8.png","assets/node_modules/expo-router/assets/error.d1ea1496f9057eb392d5bbf3732a61b7.png","assets/node_modules/expo-router/assets/file.19eeb73b9593a38f8e9f418337fc7d10.png","assets/node_modules/expo-router/assets/forward.d8b800c443b8972542883e0b9de2bdc6.png","assets/node_modules/expo-router/assets/pkg.ab19f4cbc543357183a20571f68380a3.png","assets/node_modules/expo-router/assets/react-navigation/elements/back-icon-mask.0a328cd9c1afd0afe8e3b1ec5165b1b4.png","assets/node_modules/expo-router/assets/react-navigation/elements/back-icon.35ba0eaec5a4f5ed12ca16fabeae451d.png","assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55.png","assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@2x.png","assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@3x.png","assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@4x.png","assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7.png","assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@2x.png","assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@3x.png","assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@4x.png","assets/node_modules/expo-router/assets/react-navigation/elements/search-icon.286d67d3f74808a60a78d3ebf1a5fb57.png","assets/node_modules/expo-router/assets/sitemap.412dd9275b6b48ad28f5e3d81bb1f626.png","assets/node_modules/expo-router/assets/unmatched.20e71bdf79e3a97bf55fd9e164041578.png","favicon.ico","icon.png","index.html","manifest.webmanifest","maplibre-gl-worker.mjs"];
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
