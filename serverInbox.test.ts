import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import {
  bearer,
  startServer,
  tournament,
  waitFor,
  type TestServer,
} from './serverHarness.test-support'

let server: TestServer

const startPublished = async () => {
  server = await startServer()
  await server.upload(tournament())
  return server
}

afterEach(async () => {
  await server.app.close()
})

const kindsOf = (events: { event?: string }[]) => events.map(({ event }) => event)

describe('organiser inbox', () => {
  it('tells the organiser about pairing, presence, reports and unpairing', async () => {
    await startPublished()
    const inbox = await server.inboxStream()
    const anna = await server.pair('anna')
    const stream = await server.playerStream(anna)
    await server.report(anna)
    stream.close()
    await waitFor(() => inbox.events().length === 4)
    await server.player({ method: 'DELETE', path: '/api/player/device', headers: bearer(anna) })
    await waitFor(() => inbox.events().length === 5)

    expect(kindsOf(inbox.events())).toEqual([
      'paired',
      'presence',
      'report',
      'presence',
      'unpaired',
    ])
    const [paired, , report] = inbox.events()
    expect(paired.data.keyHash).toBe(createHash('sha256').update(anna.deviceKey).digest('hex'))
    expect(inbox.text()).not.toContain(anna.deviceKey)
    expect(report.data).toMatchObject({
      participantId: 'anna',
      matchId: 'm1',
      action: 'report',
      entry: { scoreA: '2', scoreB: '1' },
    })
  })

  it('buffers while the organiser is away, without repeated reports', async () => {
    await startPublished()
    const anna = await server.pair('anna')
    await server.report(anna)
    await server.report(anna)
    await server.report(anna, { submissionId: 's2' })
    const inbox = await server.inboxStream()
    await waitFor(() => inbox.events().length === 3)
    expect(kindsOf(inbox.events())).toEqual(['paired', 'report', 'report'])
  })

  it('replays from Last-Event-ID and forgets acknowledged events', async () => {
    await startPublished()
    const anna = await server.pair('anna')
    await server.report(anna)
    await server.report(anna, { submissionId: 's2' })
    const all = await server.inboxStream()
    await waitFor(() => all.events().length === 3)
    const [paired, first] = all.events()

    const resumed = await server.inboxStream(first.id)
    await waitFor(() => resumed.events().length === 1)
    const restarted = await server.inboxStream('otherstart.99')
    await waitFor(() => restarted.events().length === 3)

    const ack = (ids: unknown) =>
      server.master({ method: 'POST', path: '/api/master/events/ack', body: { ids } })
    expect((await ack(['otherstart.1'])).status).toBe(204)
    // Only the listed event is forgotten; the one before it stays.
    expect((await ack([first.id])).status).toBe(204)
    const afterwards = await server.inboxStream()
    await waitFor(() => afterwards.events().length === 2)
    expect(afterwards.events().map(({ id }) => id)).toContain(paired.id)
    expect((await ack(paired.id)).status).toBe(400)
    expect((await ack([7])).status).toBe(400)
    expect((await ack(Array.from({ length: 501 }, () => paired.id))).status).toBe(400)
    const longest = Array.from({ length: 500 }, (_, index) => `${'x'.repeat(11)}.${1e12 + index}`)
    expect((await ack(longest)).status).toBe(204)
  })

  it('reports read receipts only for the own unread messages', async () => {
    await startPublished()
    const anna = await server.pair('anna')
    const messages = [{ id: 'msg1', to: 'anna', text: 'hi', sentAt: '2026-01-01T00:00:00Z' }]
    const selfReport = { devices: {}, reports: {}, log: [], messages, revokedDeviceIds: [] }
    await server.upload(tournament({ selfReport }))
    for (const id of ['other', 'msg1']) {
      const answer = await server.player({
        method: 'POST',
        path: `/api/player/messages/${id}/read`,
        headers: bearer(anna),
      })
      expect(answer.status).toBe(204)
    }
    const inbox = await server.inboxStream()
    await waitFor(() => inbox.events().length === 2)
    expect(inbox.events()[1].data.messageId).toBe('msg1')
  })

  it('is only available to the organiser', async () => {
    await startPublished()
    const wrong = await server.master({
      path: '/api/master/events',
      headers: { 'x-tourny-master': 'wrong' },
    })
    expect(wrong.status).toBe(401)
    const foreign = await server.master({
      path: '/api/master/events',
      headers: { host: 'evil.example' },
    })
    expect(foreign.status).toBe(421)
  })

  it('ends all streams on shutdown', async () => {
    await startPublished()
    const anna = await server.pair('anna')
    const inbox = await server.inboxStream()
    const stream = await server.playerStream(anna)
    await server.app.close()
    await waitFor(() => inbox.isEnded() && stream.isEnded())
  })
})
