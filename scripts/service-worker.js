const SHELL_CACHE_PREFIX = "live-pads-shell-";
const SHELL_CACHE = `${SHELL_CACHE_PREFIX}${SHELL_VERSION}`;
const NAVIGATION_TIMEOUT_MS = 3000;
const MATCH_OPTIONS = { ignoreSearch: true, ignoreVary: true };

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(SHELL_CACHE_PREFIX) && key !== SHELL_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(request.mode === "navigate" ? fromNetworkFirst(request) : fromCacheFirst(request));
});

/**
 * Serves files with versioned names (scripts, styles, audio) from the cache, falling back to
 * the network for anything not cached.
 */
async function fromCacheFirst(request) {
  return (await caches.match(request, MATCH_OPTIONS)) ?? fetch(request);
}

/**
 * Serves the page from the network, so it always matches the files currently published. The
 * cached page, which matches the cached files, is used when the network fails or takes longer
 * than NAVIGATION_TIMEOUT_MS.
 */
async function fromNetworkFirst(request) {
  const network = fetch(request).catch(() => undefined);
  const timeout = new Promise((resolve) => setTimeout(resolve, NAVIGATION_TIMEOUT_MS));
  const response = await Promise.race([network, timeout]);
  if (response?.ok) return response;
  return (await caches.match(request, MATCH_OPTIONS)) ?? (await network) ?? Response.error();
}
