import { describe, expect, it } from 'vitest'
import { makeMemoryStorage, makeRegistration } from '../test/playerFixtures'
import type { StreamAnswer, StreamRefusal } from './playerApi'
import { runPlayerConnection, stableStreamMs, type ConnectionState } from './playerConnection'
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

/** Runs one registration through several pauses and records how long each one was meant to be. */
const recordPauses = async (
  answer: () => StreamAnswer,
  { pauses, streamMs = 0, random = 0 }: { pauses: number; streamMs?: number; random?: number },
) => {
  const storage = makeMemoryStorage()
  const store = createRegistrationStore(() => storage)
  store.save(makeRegistration('t1'))
  const controller = new AbortController()
  const delays: number[] = []
  let time = 0
  await runPlayerConnection({
    api: { openStream: async () => answer() },
    store,
    signal: controller.signal,
    onChange: () => undefined,
    wait: async (delayMs) => {
      delays.push(delayMs)
      if (delays.length === pauses) {
        controller.abort()
      }
    },
    random: () => random,
    // Asked when a stream opens and when it ends.
    now: () => (time += streamMs),
  })
  return delays
}

describe('trying again', () => {
  it('waits longer and longer for streams that end right away', async () => {
    const delays = await recordPauses(() => open({}), { pauses: 8 })
    expect(delays).toEqual([1_000, 2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000])
  })

  it('reconnects soon after a stream that lasted', async () => {
    const delays = await recordPauses(() => open({}), { pauses: 3, streamMs: stableStreamMs })
    expect(delays).toEqual([1_000, 1_000, 1_000])
  })

  it('spreads the delays at random', async () => {
    const delays = await recordPauses(() => refused('notReady'), { pauses: 1, random: 0.5 })
    expect(delays).toEqual([6_250])
  })

  it.each(['notReady', 'unreachable'] as const)(
    'does not come back before the retry-after of %s',
    async (refusal) => {
      const answer = () => ({ ...refused(refusal), retryAfterMs: 20_000 })
      expect(await recordPauses(answer, { pauses: 1 })).toEqual([20_000])
    },
  )
})

describe('a revocation told in the stream', () => {
  const first = makeRegistration('t1')

  it('removes the key at once', async () => {
    const body = new Response('event: revoked\ndata: {}\n\n').body as ReadableStream<Uint8Array>
    const { last, stored } = await connect({ t1: { kind: 'open', body } }, [first])
    expect(last).toMatchObject({ registration: null, ended: first })
    expect(stored).toEqual([])
  })

  it('is forgotten once another key connects', async () => {
    const answers = { t1: refused('revoked'), t2: open({}) }
    const { states } = await connect(answers, [first, makeRegistration('t2')])
    expect(states[0]).toMatchObject({ status: 'connected', ended: null })
  })
})

describe('what waits to be sent for a revoked phone', () => {
  it('is given up', async () => {
    const storage = makeMemoryStorage()
    const store = createRegistrationStore(() => storage)
    store.save(makeRegistration('t1'))
    const controller = new AbortController()
    const revoked: string[] = []
    await runPlayerConnection({
      api: { openStream: async () => refused('revoked') },
      store,
      signal: controller.signal,
      onChange: () => undefined,
      onRevoked: ({ tournamentId }) => revoked.push(tournamentId),
      wait: async () => controller.abort(),
    })

    expect(revoked).toEqual(['t1'])
  })
})

describe('another tab that pairs the same participant again', () => {
  it('is picked up although the old key is revoked before the new one is stored', async () => {
    const storage = makeMemoryStorage()
    const store = createRegistrationStore(() => storage)
    store.save(makeRegistration('t1', { deviceId: 'old' }))
    const replacement = makeRegistration('t1', { deviceId: 'new' })
    const controller = new AbortController()
    const states: ConnectionState[] = []
    await runPlayerConnection({
      api: {
        openStream: async ({ deviceId }) => (deviceId === 'old' ? refused('revoked') : open({})),
      },
      store,
      signal: controller.signal,
      onChange: (state) => states.push(state),
      wait: async () => {
        if (states.at(-1)?.status === 'connecting' && states.at(-1)?.registration) {
          controller.abort()
          return
        }
        store.save(replacement)
      },
    })
    expect(states[0]).toMatchObject({ registration: null })
    expect(states[1]).toMatchObject({ status: 'connected', registration: replacement, ended: null })
  })
})
