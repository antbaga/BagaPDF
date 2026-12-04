/* BagaPDF service worker: makes the app installable and usable offline. */
const VERSION = 'bagapdf-v6';
const SHELL = ['./', 'index.html', 'app.js', 'pdfedit.js', 'tools.js', 'images.js', 'data.js', 'svg.js', 'ebook.js', 'media.js', 'ui.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const CDN = 'https://cdn.jsdelivr.net/npm/';
// libraries every tool may need; cached at install so the app works offline after the first visit
const LIBS = [
  CDN + '@cantoo/pdf-lib@2.11.1/dist/pdf-lib.min.js',
  CDN + 'pdfjs-dist@3.11.174/legacy/build/pdf.min.js',
  CDN + 'pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js',
  CDN + 'jszip@3.10.1/dist/jszip.min.js',
  CDN + 'xlsx@0.18.5/dist/xlsx.full.min.js',
  CDN + 'docx@8.5.0/build/index.umd.js',
  CDN + 'pptxgenjs@3.12.0/dist/pptxgen.min.js'
];
const RUNTIME_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL);
    // libraries: best effort, one failure must not block installation
    await Promise.all(LIBS.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // app files: network first so updates arrive, cache when offline
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      try {
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      } catch (err) {
        return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await c.match('index.html') : Response.error());
      }
    })());
    return;
  }
  if (RUNTIME_HOSTS.includes(url.hostname)) {
    // pinned libraries and fonts never change: cache first
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    })());
  }
});
