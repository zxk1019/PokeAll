// Service worker: guarda la web, los datos y las imágenes para que funcione sin internet.
// VERSION la pone el build (vite.config.ts) con un hash de los datos y la web: si algo cambia, los móviles descargan lo nuevo.
const VERSION = '__BUILD_VERSION__';
// Tambien la pone el build: todos los JS y CSS, incluida la calculadora, que index.html no menciona.
const ASSETS = [/* __BUILD_ASSETS__ */];
// Los nombres de caché siguen siendo los del nombre antiguo (TriDex): son internos y no se ven.
const CORE = `tridex-core-${VERSION}`;
const IMAGES = 'tridex-images';
const MAX_IMAGES = 2500;
// El escaner pesa unos 89 MB: solo se guarda si se usa, y aparte para no volver a bajarlo en cada version.
// Si cambia el modelo, hay que cambiar este nombre: asi se borra el antiguo. El clasificador lleva el numero en su nombre.
const SCAN = 'pokeall-scan-2';

const DATA = ['meta', 'dex', 'species', 'pokemon', 'evolutions', 'abilities', 'ability-effects', 'moves', 'items', 'learnsets', 'search', 'tones']
  .map(name => `./data/${name}.json`);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE);
    await cache.addAll(['./', './manifest.webmanifest', './icon.svg', ...DATA, ...ASSETS]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if ((key.startsWith('tridex-core-') && key !== CORE) || (key.startsWith('pokeall-scan') && key !== SCAN)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function trimImages() {
  const cache = await caches.open(IMAGES);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_IMAGES; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Sprites, ilustraciones y gritos de GitHub, y las miniaturas de la web: primero caché
  if (url.hostname === 'raw.githubusercontent.com' || (url.origin === self.location.origin && url.pathname.includes('/thumbs/'))) {
    event.respondWith((async () => {
      const cache = await caches.open(IMAGES);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.status === 200 && res.type !== 'opaque') {
        cache.put(req, res.clone());
        if (Math.random() < 0.05) trimImages();
      }
      return res;
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Paginas: primero red (para tener la ultima version), si no hay internet la de la cache (es la misma web para todas)
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => (await caches.match('./')) ?? Response.error()));
    return;
  }

  if (/\/scan\/|\.wasm$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SCAN);
      const hit = await cache.match(req, { ignoreVary: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
    return;
  }

  // Datos y archivos de la web: caché y se actualiza por detrás
  event.respondWith((async () => {
    const cache = await caches.open(CORE);
    const hit = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
    const network = fetch(req).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => hit);
    return hit ?? network;
  })());
});
