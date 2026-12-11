import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';

/**
 * Zero-dependency build-time PWA plugin that generates dist/sw.js with
 * the exact list of emitted Vite assets and a deterministic build hash,
 * working cleanly both at root and under GitHub Pages subpaths (./).
 */
function zwergenwaldOfflinePwaPlugin(): Plugin {
  return {
    name: 'zwergenwald-offline-pwa',
    apply: 'build',
    generateBundle(_options, bundle) {
      const staticAssets = [
        './',
        './index.html',
        './manifest.webmanifest',
        './icons/icon-192.png',
        './icons/icon-512.png',
        './icons/icon-maskable-512.png',
      ];
      const emittedAssets = Object.keys(bundle)
        .filter((name) => name !== 'sw.js')
        .map((name) => `./${name}`);

      const precacheUrls = Array.from(new Set([...staticAssets, ...emittedAssets])).sort();
      const hash = createHash('sha256')
        .update(precacheUrls.join('|'))
        .digest('hex')
        .slice(0, 12);
      const cacheName = `zwergenwald-${hash}`;

      const swSource = `/* Auto-generated offline service worker for Zwergenwald */
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_PATHS = ${JSON.stringify(precacheUrls, null, 2)};

function toScopedUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_PATHS.map(toScopedUrl)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('zwergenwald-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(toScopedUrl('./index.html'), copy));
          }
          return resp;
        })
        .catch(() =>
          caches
            .match(toScopedUrl('./index.html'))
            .then((cached) => cached || caches.match(toScopedUrl('./'))),
        ),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((resp) => {
        if (resp && resp.ok && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return resp;
      });
    }),
  );
});
`;

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: swSource,
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [zwergenwaldOfflinePwaPlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
