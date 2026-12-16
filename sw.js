// Cache only the app shell. Account requests and product lookups never enter this cache.
const prefix = 'wm-static-' + self.registration.scope + '-'
const version = prefix + 'b2b24a0f1cd18ede'
const files = ["./Manrope-LICENSE.txt","./assets/Sync-BL6-NH56.js","./assets/browser-CbpABQXY.js","./assets/esm-xPCZGp2m.js","./assets/exercises-BM2TmiYs.js","./assets/index-V7eO0LNL.css","./assets/index-fcz-nPOD.js","./assets/manrope-cyrillic-wght-normal-DfGDO6bq.woff2","./assets/manrope-greek-wght-normal-DYTlBpHj.woff2","./assets/manrope-latin-ext-wght-normal-C-cYlMBm.woff2","./assets/manrope-latin-wght-normal-B6Sd7_ZV.woff2","./assets/manrope-vietnamese-wght-normal-CYN2vEce.woff2","./foods.json","./icon-192.png","./icon-512.png","./icon.svg","./index.html","./manifest.webmanifest"]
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
