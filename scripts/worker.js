// Cache only the app shell. Account requests and product lookups never enter this cache.
const prefix = 'wm-static-' + self.registration.scope + '-'
const version = prefix + '__HASH__'
const files = __FILES__
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) => cache.addAll(files.map((path) => new Request(path, { cache: 'reload' })))),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})
const scope = self.registration.scope
const assets = new Set(files.map((x) => new URL(x, scope).href))
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  url.search = ''
  url.hash = ''
  const key = url.href === scope ? scope + 'index.html' : url.href
  if (assets.has(key))
    event.respondWith(
      caches.open(version).then(async (cache) => (await cache.match(key)) ?? fetch(event.request)),
    )
})
