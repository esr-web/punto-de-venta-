/* ============================================================
   SW.JS - Service Worker para funcionamiento offline
   ============================================================ */

const CACHE_NAME = 'punto-venta-v1';
const CACHE_DYNAMIC = 'punto-venta-dynamic-v1';

// Archivos locales que se cachean al instalar (app shell)
const ARCHIVOS_LOCALES = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './js/db.js',
  './js/app.js',
  './js/puntos.js',
  './js/productos.js',
  './js/ventas.js',
  './js/efectivo.js',
  './js/dependientes.js',
  './js/anotaciones.js',
  './js/backup.js',
  './js/pdf.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-512-maskable.png'
];

// Recursos externos (jsPDF) → se cachean la primera vez que se usan
const RECURSOS_EXTERNOS = [
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];

// -------- INSTALL --------
self.addEventListener('install', (event) => {
  console.log('[SW] Instalando...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        // Cachear locales (tolerante a fallos)
        return Promise.all(
          ARCHIVOS_LOCALES.map(url =>
            cache.add(url).catch(err => console.warn('[SW] No se pudo cachear:', url, err.message))
          )
        );
      })
      .then(() => self.skipWaiting())
  );
});

// -------- ACTIVATE --------
self.addEventListener('activate', (event) => {
  console.log('[SW] Activando...');
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== CACHE_DYNAMIC)
          .map(k => {
            console.log('[SW] Eliminando caché antigua:', k);
            return caches.delete(k);
          })
      );
    }).then(() => self.clients.claim())
  );
});

// -------- FETCH --------
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Solo GET
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Estrategia para jsPDF (CDN externo): cache-first
  if (RECURSOS_EXTERNOS.includes(req.url) || url.hostname === 'cdnjs.cloudflare.com') {
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          return caches.open(CACHE_DYNAMIC).then(cache => {
            cache.put(req, res.clone());
            return res;
          });
        }).catch(() => {
          // Si falla, no hay nada que hacer
          return new Response('', { status: 503 });
        });
      })
    );
    return;
  }

  // Estrategia para archivos locales: cache-first con actualización en background
  event.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req).then(res => {
        // Actualizar caché en background
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
        }
        return res;
      }).catch(() => {
        // Sin conexión: si no está en caché, devolver index.html (SPA fallback)
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('', { status: 503 });
      });

      // Devolver caché inmediatamente si existe, si no esperar fetch
      return cached || fetchPromise;
    })
  );
});

// -------- MENSAJES (para forzar actualización) --------
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});