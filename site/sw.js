// Rede primeiro, sem confiar na cópia do navegador; sem internet, mostra a última versão guardada.
const C = "over15-v5";
const BASE = ["./", "index.html", "estilo.css?v=5", "app.js?v=5", "fontes/sofia-latin.woff2", "manifest.webmanifest", "icone-192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(BASE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
