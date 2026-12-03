// Service worker de CARGOS OCE (v11)
// La app abre al instante con lo guardado en el celular (no espera a internet).
// Cuando hay versión nueva, se bajan solo los archivos que cambiaron.
const CACHE = "cargos-oce";
const FUENTES = "cargos-fuentes";
const FILES = {
 "icono-192.png": "de1591378c",
 "icono-512.png": "9c0f7a5085",
 "icono-apple-180.png": "2511cd9f54",
 "icono-maskable-512.png": "ae02b954d2",
 "index.html": "f1da6ddc4f",
 "manifest.webmanifest": "b8aaa69301",
 "recursos.bin": "82742bf0a0",
 "zxing-reader.js": "7eae17ea38",
 "zxing_reader.wasm": "8451d7fe72"
};
const key = f => f + "?h=" + FILES[f];
self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(Object.keys(FILES).map(async f => {
    if (await c.match(key(f))) return;                       // no cambió: se reutiliza
    const r = await fetch(key(f), { cache: "reload" });
    if (!r.ok) throw new Error(f + " " + r.status);
    // GitHub puede tardar unos minutos en entregar lo recién publicado: si llega una copia vieja,
    // no se instala (sigue la versión anterior) y se vuelve a probar la próxima vez que se abra
    const buf = await r.arrayBuffer();
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 10);
    if (h !== FILES[f]) throw new Error(f + " todavía no está actualizado");
    await c.put(key(f), new Response(buf, { status: 200, headers: r.headers }));
  }))));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("cargos-") && k !== CACHE && k !== FUENTES) await caches.delete(k);   // cachés viejas (solo las de CARGOS OCE: Telecom Partes y Horario Radio comparten dominio)
    const c = await caches.open(CACHE), ok = new Set(Object.keys(FILES).map(f => new URL(key(f), self.registration.scope).href));
    for (const r of await c.keys()) if (!ok.has(r.url)) await c.delete(r);                      // archivos viejos
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url), scope = self.registration.scope;
  const full = url.origin + url.pathname;
  if (full.startsWith(scope)) {
    let f = full.slice(scope.length);
    if (f === "" || f.endsWith("/")) f = "index.html";
    if (FILES[f]) {
      e.respondWith(caches.open(CACHE).then(async c => (await c.match(key(f))) || fetch(key(f), { cache: "reload" }).then(r => { if (r.ok) c.put(key(f), r.clone()); return r; })));
      return;
    }
  }
  // Letra del título (Google Fonts): se guarda la primera vez y después se usa sin internet
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FUENTES).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === "opaque") c.put(req, r.clone());
      return r;
    }));
  }
});
