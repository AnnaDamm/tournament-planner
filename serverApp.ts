import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'

type Snapshot = Record<string, unknown>

export type ServerAppOptions = {
  distDirectory: string
  indexTemplate: string
  masterToken: string
  /** Port of the viewer listener; only used to build a fallback viewer URL. */
  viewerPort: number
  viewerUrl?: string
  /** Maximum number of simultaneous live (SSE) connections, shared by both listeners. Default 200. */
  maxSseClients?: number
  /** Interval of the SSE keep-alive comment in milliseconds. Default 25000. */
  heartbeatIntervalMs?: number
  /** A live client with more unsent bytes than this is considered stalled and dropped. */
  maxClientBufferBytes?: number
}

export type ServerApp = {
  /** Serves the organiser: master config and snapshot uploads. Bind it to loopback only. */
  masterServer: Server
  /** Serves viewers: read-only config; snapshot uploads are always refused. */
  viewerServer: Server
  /** Number of currently connected live (SSE) clients across both listeners. */
  clientCount: () => number
  /** Ends all live clients, stops the heartbeat and closes both listeners. */
  close: () => Promise<void>
}

type Role = 'master' | 'viewer'

const maxSnapshotSize = 1_000_000
const defaultMaxSseClients = 200
const defaultHeartbeatIntervalMs = 25_000
// Larger than the biggest snapshot, so one slow write is tolerated but a backlog is not.
const defaultMaxClientBufferBytes = 4 * maxSnapshotSize

// Applied to every response. The page CSP is added per document (see buildPage); everything
// else may only load from its own origin.
const defaultContentSecurityPolicy =
  "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
const securityHeaders = {
  'content-security-policy': defaultContentSecurityPolicy,
  'cross-origin-opener-policy': 'same-origin',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
}

// The build inlines all scripts and styles into index.html, so the CSP allows exactly those
// blocks by hash instead of allowing inline code in general.
const inlineBlockPattern = /<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/g
const hashSource = (content: string) =>
  `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`

const buildContentSecurityPolicy = (html: string) => {
  const scriptHashes: string[] = []
  const styleHashes: string[] = []
  for (const [, tag, content] of html.matchAll(inlineBlockPattern)) {
    const hashes = tag === 'script' ? scriptHashes : styleHashes
    hashes.push(hashSource(content))
  }
  return [
    "default-src 'none'",
    `script-src ${scriptHashes.join(' ')}`,
    `style-src ${styleHashes.join(' ')}`,
    // React sets style attributes through the DOM; inline style attributes cannot run code.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}

const isJsonContentType = (contentType: string | undefined) =>
  contentType !== undefined && contentType.split(';')[0].trim().toLowerCase() === 'application/json'

const mimeTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
}

const writeJson = (response: ServerResponse, status: number, value: unknown) => {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(value))
}

const readBody = (request: IncomingMessage) =>
  new Promise<string>((resolveBody, reject) => {
    let size = 0
    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk: string) => {
      size += Buffer.byteLength(chunk)
      if (size > maxSnapshotSize) {
        reject(new Error('Snapshot too large'))
        request.destroy()
        return
      }
      body += chunk
    })
    request.on('end', () => resolveBody(body))
    request.on('error', reject)
  })

const isSnapshot = (value: unknown): value is Snapshot =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

// Defence against DNS rebinding: the master listener hands out the relay token, so it only
// answers requests addressed to the loopback names. This validates the Host header; it never
// decides the role.
const masterHostPattern = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i
const isAllowedMasterHost = (host: string | undefined) =>
  host !== undefined && masterHostPattern.test(host)

// Only the path is needed, so a fixed base keeps a malformed Host header from affecting parsing.
// Returns null for a malformed request target or Host header.
const parsePathname = (request: IncomingMessage) => {
  try {
    const host = request.headers.host
    if (host !== undefined) {
      new URL(`http://${host}`)
    }
    return new URL(request.url ?? '/', 'http://localhost').pathname
  } catch {
    return null
  }
}

const serveStaticFile = async (
  distDirectory: string,
  response: ServerResponse,
  pathname: string,
) => {
  const normalizedPath = normalize(pathname).replace(/^[/\\]+/, '')
  const filePath = resolve(join(distDirectory, normalizedPath))
  if (!filePath.startsWith(`${distDirectory}/`)) {
    return false
  }

  try {
    if (!(await stat(filePath)).isFile()) {
      return false
    }
    const extension = extname(filePath)
    response.writeHead(200, {
      'content-type': mimeTypes[extension] ?? 'application/octet-stream',
      'cache-control': extension === '.html' ? 'no-store' : 'public, max-age=3600',
    })
    const stream = createReadStream(filePath)
    stream.on('error', () => response.destroy())
    stream.pipe(response)
    return true
  } catch {
    return false
  }
}

const formatEvent = (snapshotJson: string) => `data: ${snapshotJson}\n\n`

type ClientHubOptions = {
  maxClients: number
  heartbeatIntervalMs: number
  maxBufferBytes: number
}

// Tracks the live (SSE) connections: limits their number, drops clients that do not read their
// data and keeps idle connections alive with comments.
const createClientHub = ({ maxClients, heartbeatIntervalMs, maxBufferBytes }: ClientHubOptions) => {
  const clients = new Set<ServerResponse>()
  let heartbeatTimer: NodeJS.Timeout | null = null

  const stopHeartbeatIfIdle = () => {
    if (clients.size === 0 && heartbeatTimer !== null) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  }

  const remove = (response: ServerResponse) => {
    clients.delete(response)
    stopHeartbeatIfIdle()
  }

  // A client that does not read its data would make the server buffer without limit.
  const write = (response: ServerResponse, chunk: string) => {
    if (response.writableLength > maxBufferBytes) {
      remove(response)
      response.destroy()
      return
    }
    response.write(chunk)
  }

  // Comments keep proxies from closing idle connections and make dead peers fail a write.
  const startHeartbeat = () => {
    if (heartbeatTimer !== null) {
      return
    }
    heartbeatTimer = setInterval(() => {
      for (const response of [...clients]) {
        write(response, ': keep-alive\n\n')
      }
    }, heartbeatIntervalMs)
    heartbeatTimer.unref()
  }

  return {
    isFull: () => clients.size >= maxClients,
    size: () => clients.size,
    add: (response: ServerResponse) => {
      clients.add(response)
      startHeartbeat()
      response.on('close', () => remove(response))
    },
    send: (response: ServerResponse, snapshotJson: string) => {
      write(response, formatEvent(snapshotJson))
    },
    // The event is formatted once and shared by all clients.
    broadcast: (snapshotJson: string) => {
      const event = formatEvent(snapshotJson)
      for (const response of [...clients]) {
        write(response, event)
      }
    },
    closeAll: () => {
      for (const response of [...clients]) {
        remove(response)
        response.end()
      }
    },
  }
}

export const createServerApp = (options: ServerAppOptions): ServerApp => {
  const { indexTemplate, masterToken, viewerPort } = options
  const distDirectory = resolve(options.distDirectory)
  const hub = createClientHub({
    maxClients: options.maxSseClients ?? defaultMaxSseClients,
    heartbeatIntervalMs: options.heartbeatIntervalMs ?? defaultHeartbeatIntervalMs,
    maxBufferBytes: options.maxClientBufferBytes ?? defaultMaxClientBufferBytes,
  })
  const listeners: Server[] = []
  let latestSnapshotJson: string | null = null

  // Never derived from the Host header: on the master listener it would point at the master port.
  const viewerUrl = options.viewerUrl || `http://127.0.0.1:${viewerPort}/`

  const renderIndexHtml = (role: Role) => {
    const config =
      role === 'master'
        ? {
            mode: 'local',
            role: 'master',
            viewerUrl,
            relayToken: masterToken,
          }
        : { mode: 'local', role: 'viewer' }
    const json = JSON.stringify(config).replaceAll('<', '\\u003c')
    const script = `<script>window.__TOURNY_LIVE_CONFIG__=${json}</script>`
    return indexTemplate.replace(
      /<script id="tourny-runtime-config">[\s\S]*?<\/script>/,
      () => script,
    )
  }

  // The page only depends on the role, so hashing the large inline bundle happens once per role.
  const pages = new Map<Role, { html: string; contentSecurityPolicy: string }>()
  const renderPage = (role: Role) => {
    const cached = pages.get(role)
    if (cached) {
      return cached
    }
    const html = renderIndexHtml(role)
    const page = { html, contentSecurityPolicy: buildContentSecurityPolicy(html) }
    pages.set(role, page)
    return page
  }

  // The role is decided by the listener that accepted the connection, never by request headers.
  const handleRequest = async (request: IncomingMessage, response: ServerResponse, role: Role) => {
    const pathname = parsePathname(request)
    if (pathname === null) {
      writeJson(response, 400, { error: 'Bad request' })
      return
    }

    if (role === 'master' && !isAllowedMasterHost(request.headers.host)) {
      writeJson(response, 421, { error: 'Misdirected request' })
      return
    }

    if (request.method === 'GET' && pathname === '/api/events') {
      if (hub.isFull()) {
        response.setHeader('retry-after', '5')
        writeJson(response, 503, { error: 'Too many live connections' })
        return
      }
      response.writeHead(200, {
        'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive',
        'content-type': 'text/event-stream; charset=utf-8',
      })
      response.write(': connected\n\n')
      hub.add(response)
      if (latestSnapshotJson !== null) {
        hub.send(response, latestSnapshotJson)
      }
      return
    }

    // Lets the organiser's page fetch the current token after a restart of the host. The page
    // itself may come from the service worker cache and carry an outdated token.
    if (request.method === 'GET' && pathname === '/api/master-config') {
      if (role !== 'master') {
        writeJson(response, 404, { error: 'Not found' })
        return
      }
      response.setHeader('cache-control', 'no-store')
      writeJson(response, 200, { relayToken: masterToken })
      return
    }

    if (request.method === 'POST' && pathname === '/api/snapshot') {
      if (role !== 'master') {
        writeJson(response, 403, { error: 'Snapshots are only accepted from the organiser' })
        return
      }
      if (request.headers['x-tourny-master'] !== masterToken) {
        writeJson(response, 401, { error: 'Master authorisation required' })
        return
      }

      if (!isJsonContentType(request.headers['content-type'])) {
        writeJson(response, 415, { error: 'Content-Type must be application/json' })
        return
      }

      try {
        const snapshot: unknown = JSON.parse(await readBody(request))
        if (!isSnapshot(snapshot)) {
          writeJson(response, 400, { error: 'Invalid snapshot' })
          return
        }

        const snapshotJson = JSON.stringify(snapshot)
        const changed = snapshotJson !== latestSnapshotJson
        latestSnapshotJson = snapshotJson
        if (changed) {
          hub.broadcast(snapshotJson)
        }
        response.writeHead(204)
        response.end()
      } catch {
        writeJson(response, 400, { error: 'Invalid snapshot' })
      }
      return
    }

    if (request.method !== 'GET') {
      writeJson(response, 405, { error: 'Method not allowed' })
      return
    }

    if (
      pathname !== '/' &&
      pathname !== '/index.html' &&
      (await serveStaticFile(distDirectory, response, pathname))
    ) {
      return
    }

    const page = renderPage(role)
    response.writeHead(200, {
      'cache-control': 'no-store',
      'content-security-policy': page.contentSecurityPolicy,
      'content-type': 'text/html; charset=utf-8',
    })
    response.end(page.html)
  }

  const createListener = (role: Role) => {
    const server = createServer((request, response) => {
      for (const [name, value] of Object.entries(securityHeaders)) {
        response.setHeader(name, value)
      }
      handleRequest(request, response, role).catch((error: unknown) => {
        console.error('Request failed:', error)
        if (!response.headersSent) {
          try {
            writeJson(response, 500, { error: 'Internal server error' })
          } catch (writeError) {
            console.error('Could not send error response:', writeError)
            response.destroy()
          }
        } else {
          response.destroy()
        }
      })
    })

    server.on('clientError', (_error, socket) => {
      if (socket.writable) {
        socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
      } else {
        socket.destroy()
      }
    })

    listeners.push(server)
    return server
  }

  const close = async () => {
    hub.closeAll()
    await Promise.all(
      listeners.map(
        (server) =>
          new Promise<void>((resolveClose) => {
            server.close(() => resolveClose())
            server.closeIdleConnections()
          }),
      ),
    )
  }

  return {
    masterServer: createListener('master'),
    viewerServer: createListener('viewer'),
    clientCount: hub.size,
    close,
  }
}
