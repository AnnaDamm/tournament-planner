import { mkdtemp, writeFile } from 'node:fs/promises'
import type { Server } from 'node:http'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createServerApp, type ServerApp } from './serverApp'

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
      headers: { 'x-tourny-master': 'secret' },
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

  it('refuses a foreign Host on every master route (DNS rebinding)', async () => {
    for (const path of ['/', '/api/events', '/index.html', '/api/snapshot']) {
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
    const body = JSON.stringify({ data: 'x'.repeat(1_100_000) })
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
