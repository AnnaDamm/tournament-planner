import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'

export type Snapshot = Record<string, unknown>

export const maxSnapshotSize = 1_000_000

// Applied to every response. The page CSP is added per document (see buildPage); everything
// else may only load from its own origin.
export const defaultContentSecurityPolicy =
  "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
export const securityHeaders = {
  'content-security-policy': defaultContentSecurityPolicy,
  'cross-origin-opener-policy': 'same-origin',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
}

// The build inlines all scripts and styles into index.html, so the CSP allows exactly those
// blocks by hash instead of allowing inline code in general.
export const inlineBlockPattern = /<(script|style)\b[^>]*>([\s\S]*?)<\/\1>/g
export const hashSource = (content: string) =>
  `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`

export const buildContentSecurityPolicy = (html: string) => {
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

export const isJsonContentType = (contentType: string | undefined) =>
  contentType !== undefined && contentType.split(';')[0].trim().toLowerCase() === 'application/json'

export const mimeTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
}

export const writeJson = (response: ServerResponse, status: number, value: unknown) => {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(value))
}

export const readBody = (request: IncomingMessage) =>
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

export const isSnapshot = (value: unknown): value is Snapshot =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

// Defence against DNS rebinding: the master listener hands out the relay token, so it only
// answers requests addressed to the loopback names. This validates the Host header; it never
// decides the role.
export const masterHostPattern = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i
export const isAllowedMasterHost = (host: string | undefined) =>
  host !== undefined && masterHostPattern.test(host)

// Only the path is needed, so a fixed base keeps a malformed Host header from affecting parsing.
// Returns null for a malformed request target or Host header.
export const parsePathname = (request: IncomingMessage) => {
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

export const serveStaticFile = async (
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

export type Role = 'master' | 'viewer'

type PageRendererOptions = {
  indexTemplate: string
  masterToken: string
  viewerUrl: string
}

/** Renders the index page of a role with its runtime config and content security policy. */
export const createPageRenderer = ({
  indexTemplate,
  masterToken,
  viewerUrl,
}: PageRendererOptions) => {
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
  return (role: Role) => {
    const cached = pages.get(role)
    if (cached) {
      return cached
    }
    const html = renderIndexHtml(role)
    const page = { html, contentSecurityPolicy: buildContentSecurityPolicy(html) }
    pages.set(role, page)
    return page
  }
}
