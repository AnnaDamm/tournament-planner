import { mkdtemp, writeFile } from 'node:fs/promises'
import type { Server } from 'node:http'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createServerApp } from './serverApp'

const indexTemplate =
  '<html><head><script id="tourny-runtime-config"></script></head><body>app</body></html>'
let server: Server
let port = 0

type SendOptions = {
  method?: string
  path?: string
  headers?: Record<string, string>
  body?: string
}

const send = (options: SendOptions = {}, targetPort = port) =>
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
  server = createServerApp({ distDirectory, indexTemplate, masterToken: 'secret', port: 0 })
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
  port = (server.address() as AddressInfo).port
})

afterAll(async () => {
  await new Promise((resolveClose) => server.close(resolveClose))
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

  it('serves the app on GET /', async () => {
    const response = await send({ headers: { host: 'localhost:8080' } })
    expect(response.status).toBe(200)
    expect(response.body).toContain('"role":"master"')
  })

  it('serves a viewer config for other hosts', async () => {
    const response = await send({ headers: { host: '192.168.1.5:8080' } })
    expect(response.body).toContain('"role":"viewer"')
    expect(response.body).not.toContain('secret')
  })

  it('rejects an unauthorised snapshot upload with 401', async () => {
    const response = await send({ method: 'POST', path: '/api/snapshot' })
    expect(response.status).toBe(401)
  })

  it('does not echo an unsafe Host header into the viewer URL', async () => {
    const response = await send({ headers: { host: 'localhost:8080@evil.example' } })
    expect(response.status).toBe(200)
    expect(response.body).not.toContain('evil.example')
  })

  it('escapes the injected config so it cannot close the script tag', async () => {
    const dist = await mkdtemp(join(tmpdir(), 'tourny-server-'))
    const xssServer = createServerApp({
      distDirectory: dist,
      indexTemplate,
      masterToken: 'secret',
      port: 0,
      viewerUrl: '</script><script>alert(1)</script>',
    })
    await new Promise<void>((resolveListen) => xssServer.listen(0, '127.0.0.1', resolveListen))
    try {
      const xssPort = (xssServer.address() as AddressInfo).port
      const response = await send({ headers: { host: 'localhost' } }, xssPort)
      expect(response.body).not.toContain('</script><script>')
      expect(response.body).toContain('\\u003c/script>')
    } finally {
      await new Promise((resolveClose) => xssServer.close(resolveClose))
    }
  })

  it('answers 500 and keeps serving when the handler throws', async () => {
    const dist = await mkdtemp(join(tmpdir(), 'tourny-server-'))
    const brokenServer = createServerApp({
      distDirectory: dist,
      indexTemplate: undefined as unknown as string,
      masterToken: 'secret',
      port: 0,
    })
    await new Promise<void>((resolveListen) => brokenServer.listen(0, '127.0.0.1', resolveListen))
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const brokenPort = (brokenServer.address() as AddressInfo).port
      expect((await send({}, brokenPort)).status).toBe(500)
      expect((await send({}, brokenPort)).status).toBe(500)
    } finally {
      errorSpy.mockRestore()
      await new Promise((resolveClose) => brokenServer.close(resolveClose))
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
