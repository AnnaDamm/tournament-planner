import { createHash } from 'node:crypto'
import { connect, type AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import {
  bearer,
  playerHost,
  startServer,
  tournament,
  waitFor,
  type Credentials,
  type TestServer,
} from './serverHarness.test-support'

const servers: TestServer[] = []

const start = async (...options: Parameters<typeof startServer>) => {
  const server = await startServer(...options)
  servers.push(server)
  return server
}

const startPublished = async (...options: Parameters<typeof startServer>) => {
  const server = await start(...options)
  await server.upload(tournament())
  return server
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.app.close()))
})

const hashOf = (key: string) => createHash('sha256').update(key).digest('hex')

const registration = ({ deviceId, deviceKey }: Credentials) => ({
  deviceId,
  keyHash: hashOf(deviceKey),
  pairedAt: '2026-01-01T00:00:00.000Z',
})

const selfReport = (extra: Record<string, unknown> = {}) => ({
  devices: {},
  reports: {},
  log: [],
  messages: [],
  revokedDeviceIds: [],
  ...extra,
})

const unreadMessage = {
  id: 'msg1',
  to: 'anna',
  text: 'TOP-SECRET-TEXT',
  sentAt: '2026-01-01T00:00:00.000Z',
}

const refusedStep = {
  participantId: 'anna',
  matchId: 'm1',
  submissionId: 'sub1',
  reason: 'locked',
  at: '2026-01-01T00:00:00.000Z',
}

describe('what viewers receive', () => {
  const known = { deviceId: 'old', deviceKey: 'old-key' }
  const privateSnapshot = tournament({
    selfReport: selfReport({
      devices: { anna: [registration(known)] },
      messages: [unreadMessage],
      refusals: [{ ...refusedStep, submissionId: 'SECRET-SUBMISSION' }],
    }),
  })

  const expectNoSecrets = (text: string) => {
    expect(text).toContain('"id":"t1"')
    for (const secret of [
      'selfReport"',
      'keyHash',
      hashOf('old-key'),
      'TOP-SECRET-TEXT',
      'SECRET-SUBMISSION',
    ]) {
      expect(text).not.toContain(secret)
    }
  }

  it('never contains the private section, live or replayed to a late viewer', async () => {
    const server = await start()
    const early = await server.viewerStream()
    await server.upload(privateSnapshot)
    await waitFor(() => early.events().length === 1)
    const late = await server.viewerStream()
    await waitFor(() => late.events().length === 1)
    expectNoSecrets(early.text())
    expectNoSecrets(late.text())
  })

  it('is not sent again when only the private section changes', async () => {
    const server = await startPublished()
    const viewer = await server.viewerStream()
    await server.upload(privateSnapshot)
    await server.upload(tournament({ name: 'renamed' }))
    await waitFor(() => viewer.text().includes('renamed'))
    expect(viewer.events()).toHaveLength(2)
  })

  it('offers neither master nor player endpoints data to a viewer without a key', async () => {
    const server = await start()
    await server.upload(privateSnapshot)
    for (const path of [
      '/api/master-config',
      '/api/master/events',
      '/api/player/events',
      '/api/snapshot',
      '/',
    ]) {
      const answer = await server.player({ path, headers: { 'x-tourny-master': 'secret' } })
      expect(answer.body).not.toContain('TOP-SECRET-TEXT')
      expect(answer.body).not.toContain('keyHash')
    }
  })
})

describe('pairing', () => {
  it('works once, with a fresh device id every time', async () => {
    const server = await startPublished()
    const token = await server.pairingToken('anna')
    const first = await server.redeem(token)
    expect(first.status).toBe(200)
    expect(first.headers['cache-control']).toBe('no-store')
    expect((await server.redeem(token)).status).toBe(401)
    const second = await server.pair('anna')
    expect(second.deviceId).not.toBe(JSON.parse(first.body).deviceId)
  })

  it('cancels the previous code of a participant and lets codes expire', async () => {
    let time = 0
    const server = await startPublished({ now: () => time })
    const first = await server.pairingToken('anna')
    const second = await server.pairingToken('anna')
    expect((await server.redeem(first)).status).toBe(401)
    time += 10 * 60_000
    expect((await server.redeem(second)).status).toBe(401)
  })

  it('revokes the previous device at once, also against a stale upload', async () => {
    const server = await startPublished()
    const first = await server.pair('anna')
    const stream = await server.playerStream(first)
    const second = await server.pair('anna')
    await waitFor(() => stream.isEnded())
    expect(stream.text()).toContain('event: revoked')
    await server.upload(
      tournament({ selfReport: selfReport({ devices: { anna: [registration(first)] } }) }),
    )
    expect((await server.report(first)).status).toBe(401)
    expect((await server.report(second)).status).toBe(202)
  })

  it('needs the organiser token and the master listener for codes', async () => {
    const server = await startPublished()
    const body = { tournamentId: 't1', participantId: 'anna' }
    const path = '/api/master/pairing-codes'
    const wrong = await server.master({
      method: 'POST',
      path,
      body,
      headers: { 'x-tourny-master': 'wrong' },
    })
    expect(wrong.status).toBe(401)
    const viewer = await server.player({
      method: 'POST',
      path,
      body,
      headers: { 'x-tourny-master': 'secret' },
    })
    expect(viewer.status).toBe(404)
  })

  it('limits attempts per address', async () => {
    let time = 0
    const server = await startPublished({ now: () => time })
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await server.redeem('guess')).status).toBe(401)
    }
    const refused = await server.redeem('guess')
    expect(refused.status).toBe(429)
    expect(refused.headers['retry-after']).toBe('6')
    time += 6000
    expect((await server.redeem('guess')).status).toBe(401)
  })

  it('never refuses a valid code because of failed attempts', async () => {
    const server = await startPublished({ now: () => 0 })
    for (let attempt = 0; attempt < 11; attempt += 1) {
      await server.redeem('guess')
    }
    expect((await server.redeem('guess')).status).toBe(429)
    expect((await server.redeem(await server.pairingToken('anna'))).status).toBe(200)
  })

  it('answers 503 before the first upload', async () => {
    const server = await start()
    const answer = await server.redeem(await server.pairingToken('anna'))
    expect(answer.status).toBe(503)
    expect(answer.headers['retry-after']).toBe('5')
  })
})

describe('player requests', () => {
  it('rejects a missing, unknown or wrong key with 401', async () => {
    const server = await startPublished()
    const device = await server.pair('anna')
    for (const credentials of [
      { deviceId: 'nobody', deviceKey: device.deviceKey },
      { deviceId: device.deviceId, deviceKey: 'wrong' },
      { deviceId: '', deviceKey: '' },
    ]) {
      expect((await server.report(credentials)).status).toBe(401)
    }
  })

  it('answers 409 for another tournament and 403 when switched off', async () => {
    const server = await startPublished()
    const device = await server.pair('anna')
    await server.upload(tournament({ id: 't2' }))
    expect((await server.report(device)).status).toBe(409)
    await server.upload(tournament({ selfReportingEnabled: false }))
    expect((await server.report(device)).status).toBe(403)
  })

  it('only accepts open, unlocked matches of the own side or lineup', async () => {
    const server = await startPublished()
    const anna = await server.pair('anna')
    expect((await server.report(anna, { matchId: 'm2' })).status).toBe(403)
    expect((await server.report(anna, { matchId: 'nope' })).status).toBe(404)

    const rounds = [
      {
        number: 1,
        matches: [
          { id: 'm1', a: 'anna', b: 'ben', scoreA: '2', scoreB: '0' },
          { id: 'm2', a: 'team1', b: 'team2', scoreA: '', scoreB: '', lineupB: ['anna'] },
        ],
      },
    ]
    await server.upload(tournament({ rounds }))
    expect((await server.report(anna)).status).toBe(409)
    expect((await server.report(anna, { matchId: 'm2' })).status).toBe(202)

    const reports = { m2: { state: 'open', locked: true } }
    await server.upload(tournament({ rounds, selfReport: selfReport({ reports }) }))
    expect((await server.report(anna, { matchId: 'm2' })).status).toBe(423)
  })

  it('checks the body: type, size and shape', async () => {
    const server = await startPublished()
    const anna = await server.pair('anna')
    const post = (body: unknown, type = 'application/json') =>
      server.player({
        method: 'POST',
        path: '/api/player/reports',
        headers: { ...bearer(anna), 'content-type': type },
        body,
      })
    expect((await post('{}', 'text/plain')).status).toBe(415)
    expect((await post('x'.repeat(5000))).status).toBe(413)
    expect((await post('{')).status).toBe(400)
    expect((await server.report(anna, { entry: undefined })).status).toBe(400)
    expect((await server.report(anna, { entry: { scoreA: 2 } })).status).toBe(400)
    expect((await server.report(anna, { kind: 'confirm', entry: undefined })).status).toBe(202)
  })

  it('limits reports per device', async () => {
    const server = await startPublished({ now: () => 0 })
    const anna = await server.pair('anna')
    for (let attempt = 0; attempt < 30; attempt += 1) {
      expect((await server.report(anna)).status).toBe(202)
    }
    expect((await server.report(anna)).status).toBe(429)
  })

  it('answers only to the viewer URL and the LAN address', async () => {
    const server = await startPublished({ lanAddress: '10.0.0.7' })
    const pairWithHost = (host: string) =>
      server.player({
        method: 'POST',
        path: '/api/player/pair',
        headers: { host },
        body: { token: 'guess' },
      })
    expect((await pairWithHost('evil.example:8080')).status).toBe(421)
    expect((await pairWithHost('localhost:8080')).status).toBe(421)
    expect((await pairWithHost(playerHost)).status).toBe(401)
    expect((await pairWithHost('10.0.0.7:8080')).status).toBe(401)
  })

  it('is not offered on the organiser listener', async () => {
    const server = await startPublished()
    const answer = await server.master({
      method: 'POST',
      path: '/api/player/pair',
      body: { token: 'guess' },
    })
    expect(answer.status).toBe(404)
  })

  it('says whether a refused device is revoked or unknown', async () => {
    const server = await startPublished()
    const first = await server.pair('anna')
    const second = await server.pair('anna')
    const reasonFor = async (credentials: Credentials) =>
      JSON.parse((await server.report(credentials)).body).reason
    expect(await reasonFor(first)).toBe('revoked')
    expect(await reasonFor({ ...second, deviceKey: 'wrong' })).toBe('unknown')
    expect(await reasonFor({ deviceId: 'nobody', deviceKey: 'wrong' })).toBe('unknown')
  })

  it('keeps a device that a stale upload does not list', async () => {
    const anna = { deviceId: 'anna-phone', deviceKey: 'anna-key' }
    const server = await start()
    await server.upload(
      tournament({ selfReport: selfReport({ devices: { anna: [registration(anna)] } }) }),
    )
    await server.upload(tournament({ selfReport: selfReport() }))
    expect((await server.report(anna)).status).toBe(202)
  })

  it('lets a device unpair while switched off or another tournament is open', async () => {
    const server = await startPublished()
    const unpair = (credentials: Credentials) =>
      server.player({
        method: 'DELETE',
        path: '/api/player/device',
        headers: bearer(credentials),
      })
    const anna = await server.pair('anna')
    const ben = await server.pair('ben')
    await server.upload(tournament({ selfReportingEnabled: false }))
    expect((await unpair(anna)).status).toBe(204)
    await server.upload(tournament({ id: 't2' }))
    expect((await unpair(ben)).status).toBe(204)
  })

  it('ends the access of a device that unpairs', async () => {
    const server = await startPublished()
    const anna = await server.pair('anna')
    const answer = await server.player({
      method: 'DELETE',
      path: '/api/player/device',
      headers: bearer(anna),
    })
    expect(answer.status).toBe(204)
    expect((await server.report(anna)).status).toBe(401)
  })

  it('works again after a restart once the organiser uploads', async () => {
    const anna = { deviceId: 'anna-phone', deviceKey: 'anna-key' }
    const server = await start()
    expect((await server.report(anna)).status).toBe(503)
    await server.upload(
      tournament({ selfReport: selfReport({ devices: { anna: [registration(anna)] } }) }),
    )
    expect((await server.report(anna)).status).toBe(202)
    await server.upload(
      tournament({ selfReport: selfReport({ revokedDeviceIds: [anna.deviceId] }) }),
    )
    await server.upload(
      tournament({ selfReport: selfReport({ devices: { anna: [registration(anna)] } }) }),
    )
    expect((await server.report(anna)).status).toBe(401)
  })
})

describe('slow requests on the viewer listener', () => {
  it('are cut off, while event streams stay open', async () => {
    const server = await startPublished({ viewerRequestTimeoutMs: 100 })
    const viewer = await server.viewerStream()
    const anna = await server.pair('anna')
    const stream = await server.playerStream(anna)
    const { port } = server.app.viewerServer.address() as AddressInfo
    const slow = connect(port, '127.0.0.1')
    let answer = ''
    slow.setEncoding('utf8')
    slow.on('data', (chunk: string) => (answer += chunk))
    const closed = new Promise((resolveClose) => slow.on('close', resolveClose))
    slow.write(
      `POST /api/player/pair HTTP/1.1\r\nHost: ${playerHost}\r\n` +
        'Content-Type: application/json\r\nContent-Length: 100\r\n\r\n{',
    )
    await closed
    expect(answer).toContain('HTTP/1.1 400')
    expect(viewer.isEnded()).toBe(false)
    expect(stream.isEnded()).toBe(false)
  })

  it('closes a connection that never sent anything without an answer', async () => {
    const server = await startPublished({ viewerRequestTimeoutMs: 100 })
    const { port } = server.app.viewerServer.address() as AddressInfo
    const spare = connect(port, '127.0.0.1')
    let answer = ''
    spare.setEncoding('utf8')
    spare.on('data', (chunk: string) => (answer += chunk))
    await new Promise((resolveClose) => spare.on('close', resolveClose))
    expect(answer).toBe('')
  })
})

describe('player streams', () => {
  const lockedReports = { m1: { state: 'open', locked: true } }

  it('sends the own matches and unread messages, and updates', async () => {
    const server = await startPublished()
    const anna = await server.pair('anna')
    const stream = await server.playerStream(anna)
    await waitFor(() => stream.events().length === 1)
    expect(stream.events()[0].event).toBe('state')
    expect(stream.events()[0].data.matches.map((match: any) => match.matchId)).toEqual(['m1'])

    const section = selfReport({
      devices: { anna: [registration(anna)] },
      reports: lockedReports,
      messages: [unreadMessage, { ...unreadMessage, id: 'msg2', to: 'ben', text: 'for ben' }],
    })
    await server.upload(tournament({ selfReport: section }))
    await waitFor(() => stream.events().length === 2)
    const view = stream.events()[1].data
    expect(view.matches[0].locked).toBe(true)
    expect(view.messages.map((message: any) => message.id)).toEqual(['msg1'])
    expect(stream.text()).not.toContain('keyHash')
    expect(stream.text()).not.toContain('for ben')
  })

  it('tells a phone only its own refused submissions', async () => {
    const server = await startPublished()
    const anna = await server.pair('anna')
    const stream = await server.playerStream(anna)
    await waitFor(() => stream.events().length === 1)
    expect(stream.events()[0].data.refusals).toEqual([])

    const others = [
      { ...refusedStep, participantId: 'ben', submissionId: 'ben-sub' },
      { ...refusedStep, submissionId: 'sub2', reason: 'invalid-entry', note: 'not sent' },
    ]
    const section = selfReport({
      devices: { anna: [registration(anna)] },
      refusals: [refusedStep, ...others],
    })
    await server.upload(tournament({ selfReport: section }))
    await waitFor(() => stream.events().length === 2)

    const { refusals } = stream.events()[1].data
    expect(refusals.map((refusal: any) => refusal.submissionId)).toEqual(['sub1', 'sub2'])
    expect(stream.text()).not.toContain('ben-sub')
    expect(stream.text()).not.toContain('not sent')
  })

  it('replays missed events of this server start only', async () => {
    const server = await startPublished()
    const anna = await server.pair('anna')
    const first = await server.playerStream(anna)
    await waitFor(() => first.events().length === 1)
    const lastEventId = first.events()[0].id as string
    first.close()
    await server.upload(tournament({ selfReport: selfReport({ reports: lockedReports }) }))
    await server.upload(tournament({ selfReport: selfReport({ messages: [unreadMessage] }) }))

    const resumed = await server.playerStream(anna, lastEventId)
    await waitFor(() => resumed.events().length === 2)
    const restarted = await server.playerStream(anna, 'otherstart.1')
    await waitFor(() => restarted.events().length === 1)
    expect(restarted.events()[0].data.messages).toHaveLength(1)
  })

  it('keeps two streams per device and closes the oldest for a third', async () => {
    const server = await startPublished({ maxPlayerStreams: 2 })
    const anna = await server.pair('anna')
    const ben = await server.pair('ben')
    const first = await server.playerStream(anna)
    const second = await server.playerStream(anna)
    expect((await server.playerStream(ben)).status).toBe(503)
    const third = await server.playerStream(anna)
    expect(third.status).toBe(200)
    await waitFor(() => first.isEnded())
    expect(second.isEnded()).toBe(false)
  })

  it('ends the stream when the organiser revokes the device', async () => {
    const server = await startPublished()
    const anna = await server.pair('anna')
    const stream = await server.playerStream(anna)
    await server.upload(
      tournament({ selfReport: selfReport({ revokedDeviceIds: [anna.deviceId] }) }),
    )
    await waitFor(() => stream.isEnded())
    expect(stream.text()).toContain('event: revoked')
  })
})

describe('cancelling a pairing code', () => {
  const cancel = (server: TestServer, token: string, headers?: Record<string, string>) =>
    server.master({
      method: 'POST',
      path: '/api/master/pairing-codes/cancel',
      headers,
      body: { token },
    })

  it('refuses the code afterwards, for the organiser only', async () => {
    const server = await startPublished()
    const token = await server.pairingToken('anna')
    const refused = await cancel(server, token, { 'x-tourny-master': 'wrong' })
    expect(refused.status).toBe(401)
    expect((await cancel(server, token)).status).toBe(204)
    expect((await server.redeem(token)).status).toBe(401)
  })

  it('leaves a newer code of the participant alone when it arrives late', async () => {
    const server = await startPublished()
    const first = await server.pairingToken('anna')
    const second = await server.pairingToken('anna')
    await cancel(server, first)
    expect((await server.redeem(second)).status).toBe(200)
  })
})

describe('who the phone is registered as', () => {
  it('names the participant and the tournament when pairing and on the stream', async () => {
    const server = await startPublished()
    await server.upload(
      tournament({ tournamentName: 'Club night', players: [{ id: 'anna', name: 'Anna' }] }),
    )
    const names = { tournamentName: 'Club night', participantName: 'Anna' }
    const answer = await server.redeem(await server.pairingToken('anna'))
    const paired = JSON.parse(answer.body)
    expect(paired).toMatchObject(names)
    const stream = await server.playerStream(paired)
    await waitFor(() => stream.text().includes('Club night'))
    expect(stream.text()).toContain('"participantName":"Anna"')
  })
})
