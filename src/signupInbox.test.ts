import { describe, expect, it } from 'vitest'
import type { SignupAnswer } from './domain/selfReport/signupAnswer'
import { applyInboxEvent } from './live/applyInboxEvent'
import { createAcceptedSignups } from './live/acceptedSignups'
import { createPendingSignups, type PendingSignup } from './live/pendingSignups'
import { acceptSignup, declineSignup } from './live/resolveSignup'
import type { SignupEvent } from './domain/selfReport/signupRequest'
import { createTournamentStore } from './store'
import { createEmptyTournamentSnapshot } from './domain/snapshot'
import { reportSnapshot } from './test/reportMachine'
import { makePlayers } from './test/fixtures'

const openSnapshot = () => ({
  ...createEmptyTournamentSnapshot(),
  players: makePlayers(2).map(({ id, name }) => ({ id, name })),
})

const setup = (snapshot = openSnapshot()) => {
  const store = createTournamentStore(snapshot)
  const answers: SignupAnswer[] = []
  const held: SignupEvent[] = []
  const send = (name: string, signupId: string) => {
    const data = {
      tournamentId: store.getState().tournament.id,
      participantId: '',
      deviceId: 'signup:phone',
      signupId,
      name,
      members: [],
    }
    const event = { event: 'signup', data: JSON.stringify(data) }
    const hold = (signup: SignupEvent) => held.push(signup)
    return applyInboxEvent(store, event, (answer) => answers.push(answer), hold)
  }
  return { store, answers, held, send }
}

describe('a sign-up from the inbox', () => {
  it('adds the participant, checked in, and answers with their id', () => {
    const { store, answers, send } = setup()

    expect(send(' Neu  Person ', 's1')).toBe(true)

    const added = store.getState().tournament.players.at(-1)
    expect(added).toMatchObject({ name: 'Neu Person', checkedIn: true })
    expect(answers).toEqual([
      { signupId: 's1', accepted: true, participantId: added?.id, participantName: 'Neu Person' },
    ])
  })

  it('refuses a second sign-up with the same name without adding it', () => {
    const { store, answers, send } = setup()
    send('Neu', 's1')
    const count = store.getState().tournament.players.length

    send('neu', 's2')

    expect(store.getState().tournament.players).toHaveLength(count)
    expect(answers[1]).toEqual({ signupId: 's2', accepted: false, reason: 'duplicate' })
  })

  it('refuses once the first round has started', () => {
    const { store, answers, send } = setup(reportSnapshot())
    const count = store.getState().tournament.players.length

    send('Neu', 's1')

    expect(store.getState().tournament.players).toHaveLength(count)
    expect(answers).toEqual([{ signupId: 's1', accepted: false, reason: 'started' }])
  })

  it('drops a damaged event without an answer', () => {
    const { store, answers } = setup()
    const event = {
      event: 'signup',
      data: JSON.stringify({
        tournamentId: store.getState().tournament.id,
        participantId: '',
        deviceId: 'd',
      }),
    }

    expect(applyInboxEvent(store, event, (answer) => answers.push(answer))).toBe(true)
    expect(answers).toEqual([])
  })
})

const memory = () => {
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  } as Storage
  return createAcceptedSignups(() => storage)
}

const approvalSnapshot = () => ({ ...openSnapshot(), selfSignupApproval: true })

const pendingOf = (signup: SignupEvent, tournamentId: string): PendingSignup => ({
  ...signup,
  tournamentId,
  expiresAt: 60 * 60_000,
})

describe('a sign-up that waits for the organiser', () => {
  it('is held, not added, not answered and not acknowledged', () => {
    const { store, answers, held, send } = setup(approvalSnapshot())
    const count = store.getState().tournament.players.length

    expect(send('Neu', 's1')).toBe(false)

    expect(store.getState().tournament.players).toHaveLength(count)
    expect(answers).toEqual([])
    expect(held).toEqual([{ signupId: 's1', name: 'Neu', members: [] }])
  })

  it('is refused at once when a rule is broken, so nobody has to decide', () => {
    const { answers, held, send } = setup(approvalSnapshot())

    expect(send('   ', 's1')).toBe(true)
    expect(send('Anna', 's2')).toBe(false)

    expect(held.map(({ signupId }) => signupId)).toEqual(['s2'])
    expect(answers).toEqual([{ signupId: 's1', accepted: false, reason: 'empty-name' }])
  })

  it('refuses a duplicate that exists already, without holding it', () => {
    const snapshot = approvalSnapshot()
    const { answers, held, send } = setup(snapshot)
    const taken = snapshot.players[0].name

    expect(send(taken.toUpperCase(), 's1')).toBe(true)

    expect(held).toEqual([])
    expect(answers).toEqual([{ signupId: 's1', accepted: false, reason: 'duplicate' }])
  })

  it('is added when the organiser accepts, with the answer for the phone', () => {
    const { store, held, send } = setup(approvalSnapshot())
    send(' Neu  Person ', 's1')
    const pending = pendingOf(held[0], store.getState().tournament.id)

    const answer = acceptSignup(store, pending)

    const added = store.getState().tournament.players.at(-1)
    expect(added).toMatchObject({ name: 'Neu Person', checkedIn: true })
    expect(answer).toEqual({
      signupId: 's1',
      accepted: true,
      participantId: added?.id,
      participantName: 'Neu Person',
    })
  })

  it('checks the rules again when the organiser accepts', () => {
    const { store, held, send } = setup(approvalSnapshot())
    send('Neu', 's1')
    send('Neu', 's2')
    const [first, second] = held.map((signup) => pendingOf(signup, 'x'))
    expect(held).toHaveLength(2)
    expect(acceptSignup(store, first, memory())).toMatchObject({ accepted: true })
    const count = store.getState().tournament.players.length

    const answer = acceptSignup(store, second, memory())

    expect(store.getState().tournament.players).toHaveLength(count)
    expect(answer).toMatchObject({ accepted: false, reason: 'duplicate' })
  })

  it('answers a repeated sign-up with the old answer and adds nobody twice', () => {
    const { store, held, send } = setup(approvalSnapshot())
    send('Neu', 's1')
    const accepted = memory()
    const pending = pendingOf(held[0], 'x')
    const first = acceptSignup(store, pending, accepted)
    const count = store.getState().tournament.players.length

    const again = acceptSignup(store, pending, accepted)

    expect(again).toEqual(first)
    expect(store.getState().tournament.players).toHaveLength(count)
  })

  it('is answered with a friendly refusal when the organiser declines', () => {
    const pending = pendingOf({ signupId: 's1', name: 'Neu', members: [] }, 't')

    expect(declineSignup(pending)).toEqual({ signupId: 's1', accepted: false, reason: 'declined' })
  })

  it('also applies after the start, when late sign-up is on', () => {
    const running = reportSnapshot({ snapshot: { selfSignupAfterStart: true } })
    const { store, answers, held, send } = setup(running)
    const count = store.getState().tournament.players.length

    expect(send('Spaet', 's1')).toBe(false)
    const answer = acceptSignup(store, pendingOf(held[0], 'x'))

    expect(answers).toEqual([])
    expect(store.getState().tournament.players).toHaveLength(count + 1)
    expect(answer).toMatchObject({ accepted: true, participantName: 'Spaet' })
  })
})

describe('the list of sign-ups that wait', () => {
  const entry = (signupId: string, expiresAt = 60 * 60_000): PendingSignup => ({
    signupId,
    name: signupId,
    members: [],
    tournamentId: 't',
    expiresAt,
  })

  it('keeps each sign-up once, in order of arrival, although the host repeats events', () => {
    const list = createPendingSignups()

    list.add(entry('a'))
    list.add(entry('b'))
    list.add(entry('a'))

    expect(list.getAll().map(({ signupId }) => signupId)).toEqual(['a', 'b'])
  })

  it('forgets decided and too old sign-ups, and all of them when asked', () => {
    const list = createPendingSignups()
    list.add(entry('expired', 1_000))
    list.add(entry('waiting', 100 * 60_000))
    list.add(entry('decided', 100 * 60_000))

    list.remove('decided')
    list.prune(2_000)

    expect(list.getAll().map(({ signupId }) => signupId)).toEqual(['waiting'])
    list.clear()
    expect(list.getAll()).toEqual([])
  })

  it('tells its listeners about every change', () => {
    const list = createPendingSignups()
    let notified = 0
    const unsubscribe = list.subscribe(() => (notified += 1))

    list.add(entry('a'))
    list.add(entry('a'))
    list.remove('a')
    unsubscribe()
    list.add(entry('b'))

    expect(notified).toBe(2)
  })
})
