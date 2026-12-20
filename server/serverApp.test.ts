import { mkdtemp, writeFile } from 'node:fs/promises'
import type { IncomingHttpHeaders, Server } from 'node:http'
import { request } from 'node:http'
import { connect, type AddressInfo, type Socket } from 'node:net'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createServerApp, type ServerApp } from './serverApp'
import { maxSnapshotSize } from './serverHttp'

const indexTemplate =
  '<html><head><script id="tourny-runtime-config"></script></head><body>app</body></html>'
let app: ServerApp
let masterPort = 0
let viewerPort = 0

const listen = async (server: Server) => {
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
  return (server.address() as AddressInfo).port
}
const closeApp = (target: ServerApp) =>
  Promise.all(
    [target.masterServer, target.viewerServer].map(
      (server) => new Promise((resolveClose) => server.close(resolveClose)),
    ),
  )

type SendOptions = {
  method?: string
  path?: string
  headers?: Record<string, string>
  body?: string
}

const send = (options: SendOptions = {}, targetPort = masterPort) =>
  new Promise<{ status: number; body: string }>((resolveResponse, reject) => {
    const req = request(
      {
        host: '127.0.0.1',
        port: targetPort,
        method: options.method ?? 'GET',
        path: options.path ?? '/',
        headers: options.headers,
      },
      (response) => {
        let body = ''
        response.setEncoding('utf8')
        response.on('data', (chunk: string) => (body += chunk))
        response.on('end', () => resolveResponse({ status: response.statusCode ?? 0, body }))
      },
    )
    req.on('error', reject)
    req.end(options.body)
  })

type RawResponse = { status: number; headers: IncomingHttpHeaders }

// Resolves on the response head, so it also works for endless event streams.
const sendRaw = (options: SendOptions = {}, targetPort = masterPort) =>
  new Promise<RawResponse>((resolveResponse, reject) => {
    const req = request(
      {
        host: '127.0.0.1',
        port: targetPort,
        method: options.method ?? 'GET',
        path: options.path ?? '/',
        headers: options.headers,
      },
      (response) => {
        resolveResponse({ status: response.statusCode ?? 0, headers: response.headers })
        req.destroy()
      },
    )
    req.on('error', () => {})
    req.on('close', () => reject(new Error('closed')))
    req.end(options.body)
  })

beforeAll(async () => {
  const distDirectory = await mkdtemp(join(tmpdir(), 'tourny-server-'))
  await writeFile(join(distDirectory, 'index.html'), indexTemplate)
  app = createServerApp({ distDirectory, indexTemplate, masterToken: 'secret', viewerPort: 0 })
  masterPort = await listen(app.masterServer)
  viewerPort = await listen(app.viewerServer)
})

afterAll(async () => {
  await closeApp(app)
})

describe('server app', () => {
  it('answers an invalid Host header with 400 and keeps serving', async () => {
    for (const host of ['[', 'a b']) {
      const response = await send({ headers: { host } })
      expect(response.status).toBe(400)
    }
    const after = await send()
    expect(after.status).toBe(200)
  })

  it('serves the master config on the master listener', async () => {
    const response = await send({ headers: { host: 'localhost:8080' } })
    expect(response.status).toBe(200)
    expect(response.body).toContain('"role":"master"')
    expect(response.body).toContain('"relayToken":"secret"')
  })

  it('serves a viewer config on the viewer listener even with a localhost Host header', async () => {
    for (const host of ['localhost', 'localhost:8080', '127.0.0.1', '[::1]', '192.168.1.5:8080']) {
      const response = await send({ headers: { host } }, viewerPort)
      expect(response.body).toContain('"role":"viewer"')
      expect(response.body).not.toContain('secret')
    }
  })

  it('refuses snapshots on the viewer listener even with the master token', async () => {
    const response = await send(
      {
        method: 'POST',
        path: '/api/snapshot',
        headers: { host: 'localhost', 'x-tourny-master': 'secret' },
        body: '{"a":1}',
      },
      viewerPort,
    )
    expect(response.status).toBe(403)
  })

  it('delivers a snapshot from the master to an SSE client on the viewer listener', async () => {
    let markConnected: () => void = () => {}
    const connected = new Promise<void>((resolveConnected) => (markConnected = resolveConnected))
    const received = new Promise<string>((resolveEvent, reject) => {
      let buffer = ''
      const req = request(
        { host: '127.0.0.1', port: viewerPort, path: '/api/events' },
        (response) => {
          response.setEncoding('utf8')
          response.on('data', (chunk: string) => {
            buffer += chunk
            if (buffer.includes(': connected')) {
              markConnected()
            }
            if (buffer.includes('data:')) {
              resolveEvent(buffer)
              req.destroy()
            }
          })
        },
      )
      req.on('error', reject)
      req.end()
    })
    await connected
    const post = await send({
      method: 'POST',
      path: '/api/snapshot',
      headers: { 'x-tourny-master': 'secret', 'content-type': 'application/json' },
      body: '{"hello":"viewers"}',
    })
    expect(post.status).toBe(204)
    expect(await received).toContain('{"hello":"viewers"}')
  })

  it('rejects an unauthorised snapshot upload with 401', async () => {
    const response = await send({ method: 'POST', path: '/api/snapshot' })
    expect(response.status).toBe(401)
  })

  it('does not echo an unsafe Host header into the viewer URL', async () => {
    const response = await send({ headers: { host: 'localhost:8080@evil.example' } }, viewerPort)
    expect(response.status).toBe(200)
    expect(response.body).not.toContain('evil.example')
  })

  it('hands the current token to the master listener only', async () => {
    const master = await send({ path: '/api/master-config', headers: { host: 'localhost' } })
    expect(master.status).toBe(200)
    expect(JSON.parse(master.body)).toEqual({ relayToken: 'secret' })
    const viewer = await send(
      { path: '/api/master-config', headers: { host: 'localhost' } },
      viewerPort,
    )
    expect(viewer.status).toBe(404)
    expect(viewer.body).not.toContain('secret')
    const headers = (await sendRaw({ path: '/api/master-config', headers: { host: 'localhost' } }))
      .headers
    expect(headers['cache-control']).toBe('no-store')
  })

  it('refuses a foreign Host on every master route (DNS rebinding)', async () => {
    for (const path of ['/', '/api/events', '/index.html', '/api/snapshot', '/api/master-config']) {
      for (const method of ['GET', 'POST']) {
        const response = await send({ method, path, headers: { host: 'evil.example:8080' } })
        expect(response.status).toBe(421)
        expect(response.body).not.toContain('secret')
      }
    }
  })

  it('accepts loopback Host names with any port on the master listener', async () => {
    for (const host of ['localhost', 'localhost:8080', '127.0.0.1:9999', '[::1]:8080']) {
      const response = await send({ headers: { host } })
      expect(response.status).toBe(200)
      expect(response.body).toContain('"role":"master"')
    }
  })

  it('does not restrict the Host header on the viewer listener', async () => {
    const response = await send({ headers: { host: 'evil.example' } }, viewerPort)
    expect(response.status).toBe(200)
    expect(response.body).toContain('"role":"viewer"')
  })

  it('escapes the injected config so it cannot close the script tag', async () => {
    const dist = await mkdtemp(join(tmpdir(), 'tourny-server-'))
    const xssApp = createServerApp({
      distDirectory: dist,
      indexTemplate,
      masterToken: 'secret',
      viewerPort: 0,
      viewerUrl: '</script><script>alert(1)</script>',
    })
    const xssPort = await listen(xssApp.masterServer)
    try {
      const response = await send({ headers: { host: 'localhost' } }, xssPort)
      expect(response.body).not.toContain('</script><script>')
      expect(response.body).toContain('\\u003c/script>')
    } finally {
      await closeApp(xssApp)
    }
  })

  it('answers 500 and keeps serving when the handler throws', async () => {
    const dist = await mkdtemp(join(tmpdir(), 'tourny-server-'))
    const brokenApp = createServerApp({
      distDirectory: dist,
      indexTemplate: undefined as unknown as string,
      masterToken: 'secret',
      viewerPort: 0,
    })
    const brokenPort = await listen(brokenApp.masterServer)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect((await send({}, brokenPort)).status).toBe(500)
      expect((await send({}, brokenPort)).status).toBe(500)
    } finally {
      errorSpy.mockRestore()
      await closeApp(brokenApp)
    }
  })

  it('rejects an oversized snapshot and keeps serving', async () => {
    const body = JSON.stringify({ data: 'x'.repeat(maxSnapshotSize + 100_000) })
    const outcome = await send({
      method: 'POST',
      path: '/api/snapshot',
      headers: { 'x-tourny-master': 'secret', 'content-type': 'application/json' },
      body,
    }).then(
      (response) => response.status,
      () => 'closed',
    )
    expect([400, 'closed']).toContain(outcome)
    expect((await send()).status).toBe(200)
  })
})

describe('security headers and snapshot content type', () => {
  it('sends security headers on every kind of response', async () => {
    const page = await sendRaw({ headers: { host: 'localhost' } })
    const missing = await sendRaw({ method: 'DELETE' })
    const events = await sendRaw({ path: '/api/events' })
    for (const response of [page, missing, events]) {
      expect(response.headers['x-content-type-options']).toBe('nosniff')
      expect(response.headers['referrer-policy']).toBe('no-referrer')
      expect(response.headers['x-frame-options']).toBe('DENY')
      expect(response.headers['cross-origin-opener-policy']).toBe('same-origin')
      expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'")
    }
  })

  it('allows exactly the inline blocks of the page in the CSP', async () => {
    const inlineApp = createServerApp({
      distDirectory: await mkdtemp(join(tmpdir(), 'tourny-server-')),
      indexTemplate:
        '<html><head><style>a{}</style><script id="tourny-runtime-config"></script></head><body><script type="module">run()</script></body></html>',
      masterToken: 'secret',
      viewerPort: 0,
    })
    const inlinePort = await listen(inlineApp.viewerServer)
    try {
      const response = await sendRaw({ path: '/index.html' }, inlinePort)
      const policy = response.headers['content-security-policy'] as string
      const hash = (content: string) =>
        `'sha256-${createHash('sha256').update(content).digest('base64')}'`
      const configScript = 'window.__TOURNY_LIVE_CONFIG__={"mode":"local","role":"viewer"}'
      expect(policy).toContain(`script-src ${hash(configScript)} ${hash('run()')};`)
      expect(policy).toContain(`style-src ${hash('a{}')};`)
      expect(policy).not.toMatch(/script-src[^;]*unsafe/)
    } finally {
      await inlineApp.close()
    }
  })

  it('rejects snapshots that are not application/json with 415', async () => {
    for (const headers of [
      { 'x-tourny-master': 'secret' },
      { 'x-tourny-master': 'secret', 'content-type': 'text/plain' },
      { 'x-tourny-master': 'secret', 'content-type': 'application/x-www-form-urlencoded' },
    ]) {
      const response = await send({ method: 'POST', path: '/api/snapshot', headers, body: '{}' })
      expect(response.status).toBe(415)
    }
    const accepted = await send({
      method: 'POST',
      path: '/api/snapshot',
      headers: { 'x-tourny-master': 'secret', 'content-type': 'Application/JSON; charset=utf-8' },
      body: '{}',
    })
    expect(accepted.status).toBe(204)
  })
})

describe('live connections', () => {
  const openClient = (port: number, paused = false) =>
    new Promise<Socket>((resolveSocket) => {
      const socket = connect(port, '127.0.0.1', () => {
        socket.write('GET /api/events HTTP/1.1\r\nHost: localhost\r\n\r\n')
      })
      socket.once('data', () => {
        if (paused) {
          socket.pause()
        }
        resolveSocket(socket)
      })
    })

  const waitFor = async (condition: () => boolean) => {
    for (let attempt = 0; attempt < 200 && !condition(); attempt += 1) {
      await new Promise((resolveWait) => setTimeout(resolveWait, 25))
    }
    expect(condition()).toBe(true)
  }

  const createApp = async (extra: Partial<Parameters<typeof createServerApp>[0]>) => {
    const liveApp = createServerApp({
      distDirectory: await mkdtemp(join(tmpdir(), 'tourny-server-')),
      indexTemplate,
      masterToken: 'secret',
      viewerPort: 0,
      ...extra,
    })
    return { liveApp, livePort: await listen(liveApp.masterServer) }
  }

  it('answers 503 when the live connection limit is reached and frees slots on close', async () => {
    const { liveApp, livePort } = await createApp({ maxSseClients: 2 })
    const sockets: Socket[] = []
    try {
      sockets.push(await openClient(livePort), await openClient(livePort))
      expect(liveApp.clientCount()).toBe(2)
      const refused = await send({ path: '/api/events', headers: { host: 'localhost' } }, livePort)
      expect(refused.status).toBe(503)
      sockets[0].destroy()
      await waitFor(() => liveApp.clientCount() === 1)
      sockets.push(await openClient(livePort))
      expect(liveApp.clientCount()).toBe(2)
    } finally {
      sockets.forEach((socket) => socket.destroy())
      await liveApp.close()
    }
  })

  it('drops a client that does not read its data', async () => {
    const { liveApp, livePort } = await createApp({ maxClientBufferBytes: 100_000 })
    const stalled = await openClient(livePort, true)
    const healthy = await openClient(livePort)
    healthy.on('data', () => {})
    try {
      expect(liveApp.clientCount()).toBe(2)
      for (let index = 0; index < 100 && liveApp.clientCount() === 2; index += 1) {
        await send(
          {
            method: 'POST',
            path: '/api/snapshot',
            headers: {
              host: 'localhost',
              'x-tourny-master': 'secret',
              'content-type': 'application/json',
            },
            body: JSON.stringify({ index, data: 'x'.repeat(500_000) }),
          },
          livePort,
        )
      }
      expect(liveApp.clientCount()).toBe(1)
      expect(healthy.destroyed).toBe(false)
      // Reading again drains the backlog and then reveals that the server closed the stalled one.
      const stalledClosed = new Promise<void>((resolveClose) => stalled.on('close', resolveClose))
      stalled.resume()
      await stalledClosed
      expect(healthy.destroyed).toBe(false)
    } finally {
      stalled.destroy()
      healthy.destroy()
      await liveApp.close()
    }
  })

  it('sends heartbeats and stops the timer when the last client leaves', async () => {
    const setSpy = vi.spyOn(globalThis, 'setInterval')
    const clearSpy = vi.spyOn(globalThis, 'clearInterval')
    const { liveApp, livePort } = await createApp({ heartbeatIntervalMs: 20 })
    const heartbeatCalls = () => setSpy.mock.calls.filter(([, delay]) => delay === 20).length
    try {
      expect(heartbeatCalls()).toBe(0)
      const client = await openClient(livePort)
      let received = ''
      client.on('data', (chunk: Buffer) => (received += chunk.toString()))
      await waitFor(() => received.includes(': keep-alive'))
      expect(heartbeatCalls()).toBe(1)
      const clearedBefore = clearSpy.mock.calls.length
      client.destroy()
      await waitFor(() => liveApp.clientCount() === 0)
      expect(clearSpy.mock.calls.length).toBe(clearedBefore + 1)
    } finally {
      setSpy.mockRestore()
      clearSpy.mockRestore()
      await liveApp.close()
    }
  })

  it('ends live clients and closes the listeners on close()', async () => {
    const { liveApp, livePort } = await createApp({})
    const client = await openClient(livePort)
    const ended = new Promise<void>((resolveEnd) => client.on('end', resolveEnd))
    client.resume()
    await liveApp.close()
    await ended
    expect(liveApp.clientCount()).toBe(0)
    client.destroy()
  })
})
