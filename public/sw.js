/* Marginalia service worker
 *
 * What it does:
 *  - caches the app shell (static assets, icons, offline page)
 *  - serves /offline.html when a page cannot be loaded without a network
 *
 * What it deliberately does NOT do:
 *  - it never touches /api/* (notes, auth, session): that data must always be
 *    live, and notes/passwords are never stored in a cache here.
 *
 * Bump VERSION to force every client to drop its old caches.
 */

const VERSION = "v1";
const STATIC_CACHE = `marginalia-static-${VERSION}`;
const PAGE_CACHE = `marginalia-pages-${VERSION}`;

const PRECACHE = [
  "/offline.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

const MAX_STATIC_ENTRIES = 120;
const MAX_PAGE_ENTRIES = 30;

self.addEventListener("install", (event) => {
  // No skipWaiting() here: an updated worker waits until the user taps
  // "Refresh" in the app (message SKIP_WAITING below), so nothing reloads
  // in the middle of writing a note.
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = [STATIC_CACHE, PAGE_CACHE];
      const names = await caches.keys();

      await Promise.all(
        names
          .filter((name) => name.startsWith("marginalia-") && !keep.includes(name))
          .map((name) => caches.delete(name)),
      );

      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Other origins (Google fonts, S3 attachments, Google avatars): leave alone
  if (url.origin !== self.location.origin) return;

  // Notes, auth and session traffic is never cached
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (isStaticAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
  // anything else (RSC payloads etc.) goes straight to the network
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    PRECACHE.includes(pathname) ||
    /\.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(pathname)
  );
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();

  for (let i = 0; i < keys.length - maxEntries; i++) {
    await cache.delete(keys[i]); // oldest first
  }
}

async function networkFirstPage(request) {
  try {
    const response = await fetch(request);

    if (response.ok && response.type === "basic" && !response.redirected) {
      const copy = response.clone();

      caches
        .open(PAGE_CACHE)
        .then((cache) => cache.put(request, copy))
        .then(() => trimCache(PAGE_CACHE, MAX_PAGE_ENTRIES))
        .catch(() => {});
    }

    return response;
  } catch {
    const cached = await caches.match(request, { cacheName: PAGE_CACHE });
    if (cached) return cached;

    const offline = await caches.match("/offline.html");
    return offline || Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);

  if (response.ok && response.type === "basic") {
    const copy = response.clone();

    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.put(request, copy))
      .then(() => trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES))
      .catch(() => {});
  }

  return response;
}
