/* global version, files */
// The build prepends the release hash and the list of files it emitted.
const scope = self.registration.scope
const prefix = `kosenroll:${scope}:`
const cacheName = prefix + version
const assetUrls = new Set(files.map((file) => new URL(file, scope).href))
const indexUrl = new URL('index.html', scope).href

self.addEventListener('install', (event) => {
  // A new release waits until the old game windows have closed.
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll([...assetUrls].map((url) => new Request(url, { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  const isStart =
    event.request.mode === 'navigate' &&
    (url.origin + url.pathname === scope || url.origin + url.pathname === indexUrl)
  const key = isStart ? indexUrl : url.href
  if (!assetUrls.has(key)) return
  event.respondWith(
    caches.open(cacheName).then(async (cache) => (await cache.match(key)) ?? fetch(event.request)),
  )
})
