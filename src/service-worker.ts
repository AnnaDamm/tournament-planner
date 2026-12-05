/// <reference lib="webworker" />

export {}

declare const self: ServiceWorkerGlobalScope

const baseUrl = new URL('__BASE_URL__', self.location.origin)
const previewRoot = `${baseUrl.pathname}previews/`
const isPreviewWorker = /\/previews\/pr-\d+\/$/.test(baseUrl.pathname)
const cachePrefix = `tourny-${encodeURIComponent(baseUrl.pathname)}-`
const cacheName = `${cachePrefix}__APP_VERSION__`
const offlineUrls = [
  baseUrl.pathname,
  `${baseUrl.pathname}index.html`,
  `${baseUrl.pathname}manifest.webmanifest`,
  `${baseUrl.pathname}icon.svg`,
]

self.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(offlineUrls))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', (event: FetchEvent) => {
  const request = event.request
  if (request.method !== 'GET') {
    return
  }

  const requestUrl = new URL(request.url)
  if (
    !isPreviewWorker &&
    requestUrl.origin === self.location.origin &&
    requestUrl.pathname.startsWith(previewRoot)
  ) {
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request))
    return
  }

  if (
    requestUrl.origin === self.location.origin &&
    requestUrl.pathname.startsWith(baseUrl.pathname) &&
    !isLiveRequest(request, requestUrl)
  ) {
    event.respondWith(cacheFirst(request))
  }
})

// The live-sharing API (including the endless Server-Sent Events stream) must never be
// handled by the worker: caching would never settle for SSE and would serve stale data.
// server.ts serves /api at the origin root, other deployments below the base path.
function isLiveRequest(request: Request, url: URL) {
  return (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith(`${baseUrl.pathname}api/`) ||
    (request.headers.get('accept') ?? '').includes('text/event-stream')
  )
}

// Only an HTML document of an app route may become the offline shell. Opening a file such as
// the manifest or the worker script in a tab is a navigation too, but must not replace it.
function isAppShellResponse(response: Response, url: URL) {
  const lastSegment = url.pathname.split('/').pop() ?? ''
  const isFile = lastSegment.includes('.') && lastSegment !== 'index.html'
  const mediaType = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  const isHtml = mediaType === 'text/html'
  return (
    response.ok &&
    !response.redirected &&
    response.type === 'basic' &&
    isHtml &&
    url.origin === self.location.origin &&
    url.pathname.startsWith(baseUrl.pathname) &&
    !isFile
  )
}

async function networkFirst(request: Request) {
  const cache = await caches.open(cacheName)
  try {
    const response = await fetch(new Request(request, { cache: 'no-store' }))
    if (isAppShellResponse(response, new URL(request.url))) {
      await cache.put(`${baseUrl.pathname}index.html`, response.clone())
    }
    return response
  } catch {
    return (
      (await cache.match(request)) ??
      (await cache.match(`${baseUrl.pathname}index.html`)) ??
      Response.error()
    )
  }
}

async function cacheFirst(request: Request) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) {
    return cached
  }

  const response = await fetch(request)
  if (
    response.ok &&
    response.type === 'basic' &&
    !(response.headers.get('cache-control') ?? '').includes('no-store')
  ) {
    await cache.put(request, response.clone())
  }
  return response
}
