import { mkdtemp } from 'node:fs/promises'
import { request, type IncomingHttpHeaders, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServerApp, type ServerAppOptions } from './serverApp'

export const playerHost = '192.168.1.5:8080'

const listen = async (server: Server) => {
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
  return (server.address() as AddressInfo).port
}

export type SendOptions = {
  method?: string
  path: string
  headers?: Record<string, string>
  body?: unknown
}

export type Answer = { status: number; headers: IncomingHttpHeaders; body: string }

export type StreamEvent = { id?: string; event?: string; data: any }

const parseEvents = (text: string) =>
  text
    .split('\n\n')
    .slice(0, -1)
    .filter((block) => !block.startsWith(':'))
    .map((block) => {
      const fields = Object.fromEntries(
        block.split('\n').map((line) => {
          const separator = line.indexOf(': ')
          return [line.slice(0, separator), line.slice(separator + 2)]
        }),
      )
      return { ...fields, data: JSON.parse(fields.data) } as StreamEvent
    })

export const waitFor = async (condition: () => boolean) => {
  for (let attempt = 0; attempt < 200 && !condition(); attempt += 1) {
    await new Promise((resolveWait) => setTimeout(resolveWait, 10))
  }
  if (!condition()) {
    throw new Error('Condition not met')
  }
}

const openStream = (port: number, path: string, headers: Record<string, string>) =>
  new Promise<ReturnType<typeof streamHandle>>((resolveStream, reject) => {
    const outgoing = request({ host: '127.0.0.1', port, path, headers }, (response) => {
      resolveStream(streamHandle(response, () => outgoing.destroy()))
    })
    outgoing.on('error', reject)
    outgoing.end()
  })

const streamHandle = (response: IncomingMessage, close: () => void) => {
  let text = ''
  let ended = false
  response.setEncoding('utf8')
  response.on('data', (chunk: string) => (text += chunk))
  response.on('close', () => (ended = true))
  return {
    status: response.statusCode,
    text: () => text,
    events: () => parseEvents(text),
    isEnded: () => ended,
    close,
  }
}

export type Credentials = { deviceId: string; deviceKey: string }

export const bearer = ({ deviceId, deviceKey }: Credentials) => ({
  authorization: `Bearer ${deviceId}.${deviceKey}`,
})

export const tournament = (extra: Record<string, unknown> = {}) => ({
  version: 2,
  id: 't1',
  selfReportingEnabled: true,
  players: [{ id: 'anna' }, { id: 'ben' }, { id: 'cleo' }, { id: 'dora' }],
  rounds: [
    {
      number: 1,
      matches: [
        { id: 'm1', a: 'anna', b: 'ben', scoreA: '', scoreB: '' },
        { id: 'm2', a: 'cleo', b: 'dora', scoreA: '', scoreB: '' },
      ],
    },
  ],
  ...extra,
})

export const startServer = async (options: Partial<ServerAppOptions> = {}) => {
  const app = createServerApp({
    distDirectory: await mkdtemp(join(tmpdir(), 'tourny-server-')),
    indexTemplate: '<html><script id="tourny-runtime-config"></script></html>',
    masterToken: 'secret',
    viewerPort: 8080,
    viewerUrl: `http://${playerHost}/`,
    ...options,
  })
  const masterPort = await listen(app.masterServer)
  const viewerPort = await listen(app.viewerServer)

  const send = (port: number, { method = 'GET', path, headers, body }: SendOptions) =>
    new Promise<Answer>((resolveAnswer, reject) => {
      const outgoing = request({ host: '127.0.0.1', port, method, path, headers }, (response) => {
        let text = ''
        response.setEncoding('utf8')
        response.on('data', (chunk: string) => (text += chunk))
        response.on('end', () =>
          resolveAnswer({
            status: response.statusCode ?? 0,
            headers: response.headers,
            body: text,
          }),
        )
      })
      outgoing.on('error', reject)
      outgoing.end(typeof body === 'string' ? body : body && JSON.stringify(body))
    })

  const masterHeaders = {
    host: 'localhost',
    'x-tourny-master': 'secret',
    'content-type': 'application/json',
  }
  const master = (options: SendOptions) =>
    send(masterPort, { ...options, headers: { ...masterHeaders, ...options.headers } })

  const player = (options: SendOptions) =>
    send(viewerPort, {
      ...options,
      headers: { host: playerHost, 'content-type': 'application/json', ...options.headers },
    })

  const upload = (snapshot: unknown) =>
    master({ method: 'POST', path: '/api/snapshot', body: snapshot })

  const pairingToken = async (participantId: string, tournamentId = 't1') => {
    const answer = await master({
      method: 'POST',
      path: '/api/master/pairing-codes',
      body: { tournamentId, participantId },
    })
    return JSON.parse(answer.body).token as string
  }

  const redeem = (token: string) =>
    player({ method: 'POST', path: '/api/player/pair', body: { token } })

  const pair = async (participantId: string) => {
    const answer = await redeem(await pairingToken(participantId))
    return JSON.parse(answer.body) as Credentials
  }

  const report = (credentials: Credentials, body: Record<string, unknown> = {}) =>
    player({
      method: 'POST',
      path: '/api/player/reports',
      headers: bearer(credentials),
      body: {
        matchId: 'm1',
        submissionId: 's1',
        kind: 'report',
        entry: { scoreA: '2', scoreB: '1' },
        ...body,
      },
    })

  const playerStream = (credentials: Credentials, lastEventId?: string) =>
    openStream(viewerPort, '/api/player/events', {
      host: playerHost,
      ...bearer(credentials),
      ...(lastEventId ? { 'last-event-id': lastEventId } : {}),
    })

  const inboxStream = (lastEventId?: string) =>
    openStream(masterPort, '/api/master/events', {
      ...masterHeaders,
      ...(lastEventId ? { 'last-event-id': lastEventId } : {}),
    })

  const viewerStream = () => openStream(viewerPort, '/api/events', { host: playerHost })

  return {
    app,
    master,
    player,
    upload,
    pairingToken,
    redeem,
    pair,
    report,
    playerStream,
    inboxStream,
    viewerStream,
  }
}

export type TestServer = Awaited<ReturnType<typeof startServer>>
