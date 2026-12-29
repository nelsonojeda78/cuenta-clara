/* Cuenta Clara · service worker v0.3.1
 * Estrategia: app shell precacheado, navegación network-first con respaldo offline
 * y recursos estáticos locales con cache-first. Solo se interceptan páginas de la
 * app y assets con extensión permitida del mismo origen; las API, JSON, peticiones
 * con Authorization, fuentes y wa.me quedan fuera de la caché. Sube VERSION al
 * publicar cambios de assets.
 */
const VERSION = 'cuenta-clara-v0.3.1';
const PRECACHE = [
  'index.html',
  'transparencia.html',
  'campana.html',
  'acceso.html',
  'panel.html',
  'manifest.webmanifest',
  'assets/css/styles.css',
  'assets/css/admin.css',
  'assets/css/access.css',
  'assets/css/mobile.css',
  'assets/js/access.js',
  'assets/js/acta.js',
  'assets/js/auth.js',
  'assets/js/campaign.js',
  'assets/js/config.js',
  'assets/js/data.js',
  'assets/js/github.js',
  'assets/js/home.js',
  'assets/js/layout.js',
  'assets/js/offline.js',
  'assets/js/panel.js',
  'assets/js/seed.js',
  'assets/js/store.js',
  'assets/js/transparency.js',
  'assets/js/ui.js',
  'assets/js/whatsapp.js',
  'assets/vendor/jspdf.umd.min.js',
  'assets/img/favicon.svg',
  'assets/img/favicon-32.png',
  'assets/img/icon-192.png',
  'assets/img/icon-512.png',
  'assets/img/icon-maskable-512.png',
  'assets/img/apple-touch-icon.png'
];
const APP_PAGES = ['', 'index.html', 'transparencia.html', 'campana.html', 'acceso.html', 'panel.html'];
const STATIC_ASSET = /\.(?:css|js|mjs|png|jpe?g|webp|avif|svg|ico|webmanifest|woff2?)$/i;
const PRIVATE_PATH = /(?:^|\/)(?:api|functions|auth|rest|storage|realtime)\//i;

const OFFLINE_FALLBACK = '<!doctype html><html lang="es-EC"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sin conexión · Cuenta Clara</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh;background:#f7f2e8;color:#103b37;font-family:system-ui,sans-serif;padding:24px;text-align:center}main{max-width:480px}h1{font-size:32px;line-height:1.1;margin:0 0 12px}p{line-height:1.6;color:#5b6964}a{display:inline-block;margin-top:12px;padding:12px 22px;border-radius:999px;background:#0c6258;color:#fff;text-decoration:none;font-weight:700}</style></head><body><main><h1>Estás sin conexión</h1><p>Cuenta Clara no pudo cargar esta página desde la copia guardada. Vuelve a intentarlo cuando recuperes la señal. Tus registros pendientes siguen guardados en este dispositivo.</p><a href="./index.html">Reintentar</a></main></body></html>';

function absolute(path) {
  return new URL(path, self.registration.scope).href;
}

function scopePath() {
  return new URL(self.registration.scope).pathname;
}

function isAppPage(url) {
  const scope = scopePath();
  if (!url.pathname.startsWith(scope)) return false;
  return APP_PAGES.includes(url.pathname.slice(scope.length));
}

function isStaticAsset(url) {
  const scope = scopePath();
  if (!url.pathname.startsWith(scope)) return false;
  const relative = url.pathname.slice(scope.length);
  if (PRIVATE_PATH.test(relative)) return false;
  return STATIC_ASSET.test(relative);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    try {
      // addAll es atómico: si falta un recurso no se guarda ninguno. En ese caso
      // la instalación falla y el service worker anterior sigue activo con su
      // caché intacta; el navegador reintentará en la próxima carga.
      await cache.addAll(PRECACHE.map(absolute));
    } catch (error) {
      console.warn('No se pudo completar el precaché de Cuenta Clara; se conserva la versión anterior.', error);
      throw error;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('cuenta-clara-') && key !== VERSION).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) await cache.put(request, fresh.clone()).catch(() => {});
    return fresh;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const index = await cache.match(absolute('index.html'));
    if (index) return index;
    return new Response(OFFLINE_FALLBACK, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) await cache.put(request, fresh.clone()).catch(() => {});
    return fresh;
  } catch (error) {
    return new Response('', { status: 504, statusText: 'Sin conexión' });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.headers.has('authorization')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // Solo el app shell de la PWA. Cualquier otra navegación va directa a la red.
    if (!isAppPage(url)) return;
    event.respondWith(networkFirst(request));
    return;
  }
  // Nada de API, JSON ni respuestas autenticadas en la caché: solo assets estáticos.
  if (!isStaticAsset(url)) return;
  event.respondWith(cacheFirst(request));
});
