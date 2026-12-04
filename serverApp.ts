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
}

export type ServerApp = {
  /** Serves the organiser: master config and snapshot uploads. Bind it to loopback only. */
  masterServer: Server
  /** Serves viewers: read-only config; snapshot uploads are always refused. */
  viewerServer: Server
}

type Role = 'master' | 'viewer'

const maxSnapshotSize = 1_000_000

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

const sendSnapshot = (response: ServerResponse, snapshot: Snapshot) =>
  response.write(`data: ${JSON.stringify(snapshot)}\n\n`)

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

export const createServerApp = (options: ServerAppOptions): ServerApp => {
  const { indexTemplate, masterToken, viewerPort } = options
  const distDirectory = resolve(options.distDirectory)
  const clients = new Set<ServerResponse>()
  let latestSnapshot: Snapshot | null = null
  let latestSnapshotJson: string | null = null

  // Never derived from the Host header: on the master listener it would point at the master port.
  const viewerUrl = options.viewerUrl || `http://127.0.0.1:${viewerPort}/`

  const broadcast = (snapshot: Snapshot) => {
    for (const response of clients) {
      sendSnapshot(response, snapshot)
    }
  }

  const renderIndex = (role: Role) => {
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
      response.writeHead(200, {
        'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive',
        'content-type': 'text/event-stream; charset=utf-8',
      })
      response.write(': connected\n\n')
      clients.add(response)
      if (latestSnapshot) {
        sendSnapshot(response, latestSnapshot)
      }
      request.on('close', () => clients.delete(response))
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

      try {
        const snapshot: unknown = JSON.parse(await readBody(request))
        if (!isSnapshot(snapshot)) {
          writeJson(response, 400, { error: 'Invalid snapshot' })
          return
        }

        const snapshotJson = JSON.stringify(snapshot)
        const changed = snapshotJson !== latestSnapshotJson
        latestSnapshot = snapshot
        latestSnapshotJson = snapshotJson
        if (changed) {
          broadcast(snapshot)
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

    if (pathname !== '/' && (await serveStaticFile(distDirectory, response, pathname))) {
      return
    }

    const html = renderIndex(role)
    response.writeHead(200, {
      'cache-control': 'no-store',
      'content-type': 'text/html; charset=utf-8',
    })
    response.end(html)
  }

  const createListener = (role: Role) => {
    const server = createServer((request, response) => {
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

    return server
  }

  return { masterServer: createListener('master'), viewerServer: createListener('viewer') }
}
