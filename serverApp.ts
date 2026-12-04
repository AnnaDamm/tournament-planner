import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { createClientHub } from './serverHub.js'
import {
  createPageRenderer,
  isAllowedMasterHost,
  isJsonContentType,
  isSnapshot,
  maxSnapshotSize,
  parsePathname,
  readBody,
  securityHeaders,
  serveStaticFile,
  writeJson,
  type Role,
} from './serverHttp.js'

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

const defaultMaxSseClients = 200
const defaultHeartbeatIntervalMs = 25_000
// Larger than the biggest snapshot, so one slow write is tolerated but a backlog is not.
const defaultMaxClientBufferBytes = 4 * maxSnapshotSize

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

  const renderPage = createPageRenderer({ indexTemplate, masterToken, viewerUrl })

  const handleEvents = (response: ServerResponse) => {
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
  }

  // Lets the organiser's page fetch the current token after a restart of the host. The page
  // itself may come from the service worker cache and carry an outdated token.
  const handleMasterConfig = (response: ServerResponse, role: Role) => {
    if (role !== 'master') {
      writeJson(response, 404, { error: 'Not found' })
      return
    }
    response.setHeader('cache-control', 'no-store')
    writeJson(response, 200, { relayToken: masterToken })
  }

  const storeSnapshot = async (request: IncomingMessage, response: ServerResponse) => {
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
  }

  const handleSnapshotUpload = async (
    request: IncomingMessage,
    response: ServerResponse,
    role: Role,
  ) => {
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

    await storeSnapshot(request, response)
  }

  const handlePage = async (response: ServerResponse, pathname: string, role: Role) => {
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
      handleEvents(response)
      return
    }

    if (request.method === 'GET' && pathname === '/api/master-config') {
      handleMasterConfig(response, role)
      return
    }

    if (request.method === 'POST' && pathname === '/api/snapshot') {
      await handleSnapshotUpload(request, response, role)
      return
    }

    if (request.method !== 'GET') {
      writeJson(response, 405, { error: 'Method not allowed' })
      return
    }

    await handlePage(response, pathname, role)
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
