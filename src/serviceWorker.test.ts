import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { beforeAll, describe, expect, it } from 'vitest'
import { prepareServiceWorker } from './serviceWorkerBuild'

// The worker is a plain script without exports, so the tests run the real source in a sandbox
// with the same preparation as vite.config.ts (placeholders replaced, types stripped).

type FakeResponse = {
  ok: boolean
  type: string
  headers: { get: (name: string) => string | null }
  body: string
  clone: () => FakeResponse
}
type FakeRequest = {
  method: string
  url: string
  mode: string
  headers: { get: (name: string) => string | null }
}
type Listener = (event: Record<string, unknown>) => void

const origin = 'https://example.test'

const response = (
  body: string,
  { ok = true, type = 'basic', headers = {} as Record<string, string> } = {},
): FakeResponse => {
  const item: FakeResponse = {
    ok,
    type,
    body,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    clone: () => item,
  }
  return item
}

const request = (
  path: string,
  { method = 'GET', mode = 'cors', accept = '', url = '' } = {},
): FakeRequest => ({
  method,
  url: url || `${origin}${path}`,
  mode,
  headers: { get: (name) => (name.toLowerCase() === 'accept' ? accept : null) },
})

// Like a real Cache, every key is resolved to an absolute URL; there is no path fallback.
const keyOf = (input: string | FakeRequest) =>
  new URL(typeof input === 'string' ? input : input.url, origin).href

const createCaches = () => {
  const stores = new Map<string, Map<string, FakeResponse>>()
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, FakeResponse>()
    stores.set(name, store)
    return {
      addAll: async (urls: string[]) => {
        urls.forEach((url) => store.set(keyOf(url), response(`precached ${url}`)))
      },
      match: async (input: string | FakeRequest) => store.get(keyOf(input)),
      put: async (input: string | FakeRequest, value: FakeResponse) => {
        store.set(keyOf(input), value)
      },
    }
  }
  return {
    stores,
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  }
}

const bases = ['/app/', '/app/previews/pr-12/']
const scripts = new Map<string, string>()

beforeAll(async () => {
  const source = readFileSync(new URL('./service-worker.ts', import.meta.url), 'utf8')
  for (const baseUrl of bases) {
    scripts.set(baseUrl, await prepareServiceWorker(source, { appVersion: 'v1', baseUrl }))
  }
})

const createWorker = (base = '/app/') => {
  const listeners = new Map<string, Listener>()
  const caches = createCaches()
  const calls = { skipWaiting: 0, claim: 0 }
  let fetchImpl: (input: FakeRequest) => Promise<FakeResponse> = async () => response('network')
  const fetched: FakeRequest[] = []
  const scope = {
    location: { origin },
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: async () => {
      calls.skipWaiting += 1
    },
    clients: {
      claim: async () => {
        calls.claim += 1
      },
    },
  }
  class FakeRequestClass {
    method: string
    url: string
    mode: string
    headers: FakeRequest['headers']
    cache?: string
    constructor(input: FakeRequest, init: { cache?: string } = {}) {
      this.method = input.method
      this.url = input.url
      this.mode = input.mode
      this.headers = input.headers
      this.cache = init.cache
    }
  }
  const code = scripts.get(base)!
  runInNewContext(code, {
    self: scope,
    caches,
    URL,
    Promise,
    Request: FakeRequestClass,
    Response: { error: () => response('error', { ok: false, type: 'error' }) },
    fetch: async (input: FakeRequest) => {
      fetched.push(input)
      return fetchImpl(input)
    },
  })

  const dispatch = async (type: string, event: Record<string, unknown> = {}) => {
    const waited: Promise<unknown>[] = []
    let responded: Promise<FakeResponse> | undefined
    listeners.get(type)!({
      ...event,
      waitUntil: (promise: Promise<unknown>) => waited.push(promise),
      respondWith: (promise: Promise<FakeResponse>) => {
        responded = promise
      },
    })
    await Promise.all(waited)
    return responded ? await responded : undefined
  }
  const handles = (item: FakeRequest) => {
    let handled = false
    listeners.get('fetch')!({
      request: item,
      respondWith: () => {
        handled = true
      },
    })
    return handled
  }
  return {
    caches,
    calls,
    fetched,
    dispatch,
    handles,
    setFetch: (impl: typeof fetchImpl) => {
      fetchImpl = impl
    },
    cacheName: `tourny-${encodeURIComponent(base)}-v1`,
  }
}

describe('service worker lifecycle', () => {
  it('precaches the app shell on install and activates at once', async () => {
    const worker = createWorker()
    await worker.dispatch('install')
    const store = worker.caches.stores.get(worker.cacheName)!
    expect([...store.keys()]).toEqual([
      `${origin}/app/`,
      `${origin}/app/index.html`,
      `${origin}/app/manifest.webmanifest`,
      `${origin}/app/icon.svg`,
    ])
    expect(worker.calls.skipWaiting).toBe(1)
  })

  it('deletes only older caches of its own base path on activate', async () => {
    const worker = createWorker()
    const { stores } = worker.caches
    stores.set(worker.cacheName, new Map())
    stores.set(`tourny-${encodeURIComponent('/app/')}-v0`, new Map())
    stores.set(`tourny-${encodeURIComponent('/other/')}-v0`, new Map())
    stores.set('unrelated', new Map())
    await worker.dispatch('activate')
    expect([...stores.keys()].sort()).toEqual(
      [worker.cacheName, `tourny-${encodeURIComponent('/other/')}-v0`, 'unrelated'].sort(),
    )
    expect(worker.calls.claim).toBe(1)
  })

  it('skips waiting only for the SKIP_WAITING message', async () => {
    const worker = createWorker()
    await worker.dispatch('message', { data: { type: 'OTHER' } })
    await worker.dispatch('message', { data: null })
    expect(worker.calls.skipWaiting).toBe(0)
    await worker.dispatch('message', { data: { type: 'SKIP_WAITING' } })
    expect(worker.calls.skipWaiting).toBe(1)
  })
})

describe('service worker request classification', () => {
  it('ignores requests that are not GET', () => {
    const worker = createWorker()
    expect(worker.handles(request('/app/assets/a.js', { method: 'POST' }))).toBe(false)
  })

  it('handles static assets below the base path', () => {
    const worker = createWorker()
    expect(worker.handles(request('/app/assets/a.js'))).toBe(true)
  })

  it('ignores other origins and paths outside the base path', () => {
    const worker = createWorker()
    expect(worker.handles(request('/x', { url: 'https://cdn.test/app/a.js' }))).toBe(false)
    expect(worker.handles(request('/elsewhere/a.js'))).toBe(false)
  })

  it('never handles the live-sharing API, at the origin root or below the base path', () => {
    const worker = createWorker()
    expect(worker.handles(request('/api/live'))).toBe(false)
    expect(worker.handles(request('/app/api/live'))).toBe(false)
  })

  it('never handles event streams, whatever the path', () => {
    const worker = createWorker()
    expect(worker.handles(request('/app/stream', { accept: 'text/event-stream' }))).toBe(false)
    expect(worker.handles(request('/app/stream', { accept: 'text/html,text/event-stream' }))).toBe(
      false,
    )
  })

  it('handles navigations with network-first', () => {
    const worker = createWorker()
    expect(worker.handles(request('/app/some/route', { mode: 'navigate' }))).toBe(true)
  })

  it('leaves preview deployments to their own worker', () => {
    const root = createWorker('/app/')
    expect(root.handles(request('/app/previews/pr-12/assets/a.js'))).toBe(false)
    expect(root.handles(request('/app/previews/pr-12/', { mode: 'navigate' }))).toBe(false)
    const preview = createWorker('/app/previews/pr-12/')
    expect(preview.handles(request('/app/previews/pr-12/assets/a.js'))).toBe(true)
    expect(preview.handles(request('/app/previews/pr-12/', { mode: 'navigate' }))).toBe(true)
  })
})

const fetchEvent = async (worker: ReturnType<typeof createWorker>, item: FakeRequest) =>
  worker.dispatch('fetch', { request: item })

const htmlHeaders = { 'content-type': 'text/html; charset=utf-8' }

describe('service worker caching', () => {
  it('navigations go to the network without the HTTP cache and refresh the cached shell', async () => {
    const worker = createWorker()
    worker.setFetch(async () => response('network', { headers: htmlHeaders }))
    const result = await fetchEvent(worker, request('/app/', { mode: 'navigate' }))
    expect(result?.body).toBe('network')
    expect((worker.fetched[0] as unknown as { cache: string }).cache).toBe('no-store')
    expect(worker.caches.stores.get(worker.cacheName)!.get(`${origin}/app/index.html`)?.body).toBe(
      'network',
    )
  })

  it('does not cache a failed navigation response but returns it', async () => {
    const worker = createWorker()
    worker.setFetch(async () => response('missing', { ok: false }))
    const result = await fetchEvent(worker, request('/app/', { mode: 'navigate' }))
    expect(result?.body).toBe('missing')
    expect(worker.caches.stores.get(worker.cacheName)!.has(`${origin}/app/index.html`)).toBe(false)
  })

  it('serves the cached page of the request, then the shell, then an error when offline', async () => {
    const worker = createWorker()
    worker.setFetch(async () => {
      throw new Error('offline')
    })
    const none = await fetchEvent(worker, request('/app/a', { mode: 'navigate' }))
    expect(none?.type).toBe('error')

    const store = worker.caches.stores.get(worker.cacheName)!
    store.set(`${origin}/app/index.html`, response('shell'))
    const shell = await fetchEvent(worker, request('/app/a', { mode: 'navigate' }))
    expect(shell?.body).toBe('shell')

    store.set(`${origin}/app/a`, response('page a'))
    const page = await fetchEvent(worker, request('/app/a', { mode: 'navigate' }))
    expect(page?.body).toBe('page a')
  })

  it('keeps the cached shell when a non-HTML resource is opened as a navigation', async () => {
    const worker = createWorker()
    const store =
      (await worker.caches.open(worker.cacheName), worker.caches.stores.get(worker.cacheName)!)
    store.set(`${origin}/app/index.html`, response('shell'))
    worker.setFetch(async () =>
      response('{}', { headers: { 'content-type': 'application/manifest+json' } }),
    )
    const result = await fetchEvent(
      worker,
      request('/app/manifest.webmanifest', { mode: 'navigate' }),
    )
    expect(result?.body).toBe('{}')
    expect(store.get(`${origin}/app/index.html`)?.body).toBe('shell')
  })

  it('keeps the cached shell for HTML-typed files, cross-origin and non-basic responses', async () => {
    const worker = createWorker()
    const store =
      (await worker.caches.open(worker.cacheName), worker.caches.stores.get(worker.cacheName)!)
    store.set(`${origin}/app/index.html`, response('shell'))
    worker.setFetch(async () => response('other', { type: 'cors', headers: htmlHeaders }))
    await fetchEvent(worker, request('/app/route', { mode: 'navigate' }))
    worker.setFetch(async () => response('file', { headers: htmlHeaders }))
    await fetchEvent(worker, request('/app/sw.js', { mode: 'navigate' }))
    expect(store.get(`${origin}/app/index.html`)?.body).toBe('shell')
  })

  it('updates the shell with an HTML navigation to an app route', async () => {
    const worker = createWorker()
    worker.setFetch(async () => response('fresh', { headers: htmlHeaders }))
    await fetchEvent(worker, request('/app/tournament/1', { mode: 'navigate' }))
    expect(worker.caches.stores.get(worker.cacheName)!.get(`${origin}/app/index.html`)?.body).toBe(
      'fresh',
    )
  })

  it('serves assets from the cache without asking the network', async () => {
    const worker = createWorker()
    worker.caches.stores.set(
      worker.cacheName,
      new Map([[`${origin}/app/assets/a.js`, response('cached')]]),
    )
    const result = await fetchEvent(worker, request('/app/assets/a.js'))
    expect(result?.body).toBe('cached')
    expect(worker.fetched).toHaveLength(0)
  })

  it('fetches and stores assets that are not cached yet', async () => {
    const worker = createWorker()
    const result = await fetchEvent(worker, request('/app/assets/a.js'))
    expect(result?.body).toBe('network')
    expect(worker.caches.stores.get(worker.cacheName)!.has(`${origin}/app/assets/a.js`)).toBe(true)
  })

  it.each([
    ['a failed response', { ok: false }],
    ['a non-basic (cross-origin or opaque) response', { type: 'cors' }],
    ['a response marked no-store', { headers: { 'cache-control': 'private, no-store' } }],
  ])('does not store %s', async (_name, options) => {
    const worker = createWorker()
    worker.setFetch(async () => response('network', options))
    const result = await fetchEvent(worker, request('/app/assets/a.js'))
    expect(result?.body).toBe('network')
    expect(worker.caches.stores.get(worker.cacheName)!.has(`${origin}/app/assets/a.js`)).toBe(false)
  })
})
