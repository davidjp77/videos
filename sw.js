// La página se pide PRIMERO a internet (sin copias viejas) y, si en 4 segundos no llegó, sale la guardada: así una versión
// nueva se ve la primera vez que se abre la app con señal. Lo demás (íconos) sale de la copia guardada.
// El número tiene que ser igual al de VERSION_APP en index.html: se suben juntos en cada publicación.
const PREFIJO = 'mis-videos-'; const VERSION = PREFIJO + '1.0.1';
const ESPERA = 4000, ARCHIVOS = ['./', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'icono-maskable-512.png'];

// Guarda sin usar la copia del navegador (la publicación deja usarla 10 minutos) y nunca una respuesta redirigida.
async function bajar(cache, url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok || r.redirected) throw new Error('No se pudo bajar ' + url);
  await cache.put(url, r.clone()); return r;
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(ARCHIVOS.map(u => bajar(c, u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { // borra solo lo de esta app: otras de la misma dirección comparten el lugar
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIJO) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // el programa y YouTube, directo
  const cache = caches.open(VERSION);
  const url = new URL(req.url), nombre = url.pathname.endsWith('/manifest.webmanifest') && url.searchParams.get('n');
  if (nombre) { // el nombre que eligió el papá, para el ícono que se instala
    e.respondWith(cache.then(c => c.match('manifest.webmanifest')).then(r => r || fetch('manifest.webmanifest')).then(r => r.json())
      .then(m => new Response(JSON.stringify(Object.assign(m, { name: nombre, short_name: nombre })), { headers: { 'Content-Type': 'application/manifest+json' } })));
    return;
  }
  if (req.mode !== 'navigate') { e.respondWith(cache.then(c => c.match(req)).then(r => r || fetch(req))); return; }
  const nueva = cache.then(c => bajar(c, './'));
  e.waitUntil(nueva.catch(() => {}));
  e.respondWith(cache.then(c => c.match('./')).then(guardada => {
    if (!guardada) return nueva;
    return Promise.race([nueva, new Promise(listo => setTimeout(listo, ESPERA, guardada))]).catch(() => guardada);
  }));
});
