import { afterEach, describe, expect, it } from 'vitest'
import { startServer, waitFor, type TestServer } from './serverHarness.test-support'
import { applyInboxEvent } from '../src/live/applyInboxEvent'
import { createInboxConsumer } from '../src/live/inboxReader'
import { createTournamentStore } from '../src/store'
import { reportSnapshot, WIN_A } from '../src/test/reportMachine'

let server: TestServer

afterEach(async () => {
  await server.app.close()
})

/** Reads everything waiting in the inbox once, as the organiser's page does. */
const processInbox = async (store: ReturnType<typeof createTournamentStore>) => {
  const stream = await server.inboxStream()
  await waitFor(() => stream.events().some((event) => event.event === 'report'))
  const consume = createInboxConsumer({
    api: {
      openInbox: () => Promise.reject(new Error('not used')),
      acknowledgeEvents: async (ids) => {
        await server.master({ method: 'POST', path: '/api/master/events/ack', body: { ids } })
      },
    },
    handle: (event) => applyInboxEvent(store, event),
    save: () => true,
  })
  consume(
    stream.events().map(({ id, event = '', data }) => ({ id, event, data: JSON.stringify(data) })),
  )
  stream.close()
}

describe('a result reported by the players', () => {
  it('reaches the tournament and the phones', async () => {
    server = await startServer()
    const store = createTournamentStore(reportSnapshot())
    const upload = () => server.upload(store.getState().tournament)
    await upload()
    const tournamentId = store.getState().tournament.id
    const first = JSON.parse(
      (await server.redeem(await server.pairingToken('p1', tournamentId))).body,
    )
    const second = JSON.parse(
      (await server.redeem(await server.pairingToken('p2', tournamentId))).body,
    )

    const reported = await server.report(first, { submissionId: 'one', entry: WIN_A })
    expect(reported.status).toBe(202)
    await processInbox(store)
    await upload()

    const phone = await server.playerStream(second)
    await waitFor(() => phone.events().length > 0)
    expect(phone.events()[0].data.matches[0]).toMatchObject({
      matchId: 'm1',
      side: 'b',
      names: { a: ['p1'], b: ['p2'] },
      isRoundStarted: true,
      format: { winningGames: 1 },
      report: { state: 'reported', first: { side: 'a', submissionId: 'one', entry: WIN_A } },
    })

    await server.report(second, { submissionId: 'two', kind: 'confirm', entry: WIN_A })
    await processInbox(store)
    await upload()

    expect(store.getState().tournament.rounds[0].matches[0]).toMatchObject({
      scoreA: '21',
      scoreB: '15',
    })
    await waitFor(() => phone.events().at(-1)?.data.matches[0].result !== undefined)
    expect(phone.events().at(-1)?.data.matches[0]).toMatchObject({
      result: { scoreA: '21', scoreB: '15' },
      report: { state: 'confirmed' },
    })

    // Acknowledged events are gone, so a new connection gets no report again.
    const inbox = await server.inboxStream()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(inbox.events().filter((event) => event.event === 'report')).toEqual([])
    inbox.close()
    phone.close()
  })
})
