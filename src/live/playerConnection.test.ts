import { describe, expect, it } from 'vitest'
import { makeMemoryStorage, makeRegistration } from '../test/playerFixtures'
import type { StreamAnswer, StreamRefusal } from './playerApi'
import { runPlayerConnection, type ConnectionState } from './playerConnection'
import { createRegistrationStore, type PlayerRegistration } from './playerSession'

const refused = (refusal: StreamRefusal): StreamAnswer => ({ kind: 'refused', refusal })

const open = (data: unknown): StreamAnswer => {
  const chunk = `event: state\ndata: ${JSON.stringify(data)}\n\n`
  const body = new Response(chunk).body as ReadableStream<Uint8Array>
  return { kind: 'open', body }
}

/** Runs until the first pause or the end, with one answer per tournament. */
const connect = async (
  answers: Record<string, StreamAnswer>,
  registrations: PlayerRegistration[],
) => {
  const storage = makeMemoryStorage()
  const store = createRegistrationStore(() => storage)
  registrations.toReversed().forEach(store.save)
  const controller = new AbortController()
  const states: ConnectionState[] = []
  await runPlayerConnection({
    api: { openStream: async ({ tournamentId }) => answers[tournamentId] },
    store,
    signal: controller.signal,
    onChange: (state) => states.push(state),
    wait: async () => controller.abort(),
  })
  return { states, last: states.at(-1), stored: store.list() }
}

describe('connection of a phone', () => {
  const first = makeRegistration('t1')
  const second = makeRegistration('t2')

  it('shows the names the host sends and remembers them', async () => {
    const names = { participantName: 'Anna B', tournamentName: 'Cup' }
    const { states, stored } = await connect({ t1: open(names) }, [first])
    expect(states.map((state) => state.status)).toEqual(['connected', 'connected', 'connecting'])
    expect(stored[0]).toMatchObject(names)
  })

  it('uses the key of the tournament that is open', async () => {
    const answers = { t1: refused('otherTournament'), t2: open({}) }
    const { states, stored } = await connect(answers, [first, second])
    expect(states[0]).toMatchObject({ status: 'connected', registration: second })
    expect(stored).toHaveLength(2)
  })

  it('deletes a revoked key and says so', async () => {
    const { last, stored } = await connect({ t1: refused('revoked') }, [first])
    expect(last).toMatchObject({ registration: null, ended: first })
    expect(stored).toEqual([])
  })

  it.each(['unknownDevice', 'otherTournament', 'disabled', 'notReady', 'unreachable'] as const)(
    'keeps the key when the host answers %s',
    async (refusal) => {
      const { last, stored } = await connect({ t1: refused(refusal) }, [first])
      expect(last).toMatchObject({ registration: first, status: refusal })
      expect(stored).toEqual([first])
    },
  )
})
