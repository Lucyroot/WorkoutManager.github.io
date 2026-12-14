// Cache only the app shell. Account requests and product lookups never enter this cache.
const prefix = 'wm-static-' + self.registration.scope + '-'
const version = prefix + 'f519d1302400d02c'
const files = ["./Manrope-LICENSE.txt","./assets/Sync-9V9vJO-0.js","./assets/esm-xPCZGp2m.js","./assets/index-4wyt3Fuc.js","./assets/index-Cn_CWbG4.css","./assets/manrope-cyrillic-wght-normal-DfGDO6bq.woff2","./assets/manrope-greek-wght-normal-DYTlBpHj.woff2","./assets/manrope-latin-ext-wght-normal-C-cYlMBm.woff2","./assets/manrope-latin-wght-normal-B6Sd7_ZV.woff2","./assets/manrope-vietnamese-wght-normal-CYN2vEce.woff2","./foods.json","./icon-192.png","./icon-512.png","./icon.svg","./index.html","./manifest.webmanifest"]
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
