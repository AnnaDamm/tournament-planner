import { describe, expect, it } from 'vitest'
import type { SignupAnswer } from '../domain/selfReport/signupAnswer'
import { createAcceptedSignups } from './acceptedSignups'
import { createSignupHolder } from './holdSignup'
import { createPendingSignups } from './pendingSignups'

const setup = () => {
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  } as Storage
  const list = createPendingSignups()
  const accepted = createAcceptedSignups(() => storage)
  const answers: SignupAnswer[] = []
  const hold = createSignupHolder({ list, accepted, now: () => 5_000 })
  const send = (signup: { signupId: string; expiresInMs?: number }) =>
    hold({ name: 'Anna', members: [], ...signup }, 't1', (answer) => answers.push(answer))
  return { list, accepted, answers, send }
}

describe('holding a sign-up for the organiser', () => {
  it('lists it until the host stops waiting, counted on the clock of this browser', () => {
    const { list, send } = setup()

    send({ signupId: 's1', expiresInMs: 30_000 })

    expect(list.getAll()).toEqual([
      { signupId: 's1', name: 'Anna', members: [], tournamentId: 't1', expiresAt: 35_000 },
    ])
    list.prune(34_999)
    expect(list.getAll()).toHaveLength(1)
    list.prune(35_000)
    expect(list.getAll()).toHaveLength(0)
  })

  it('does not list one whose time has run out already', () => {
    const { list, send } = setup()

    send({ signupId: 's1', expiresInMs: 0 })

    expect(list.getAll()).toEqual([])
  })

  it('keeps one for an hour when the host does not say how long', () => {
    const { list, send } = setup()

    send({ signupId: 's1' })

    expect(list.getAll()[0].expiresAt).toBe(5_000 + 60 * 60_000)
  })

  it('answers one that was accepted before again, and lists nobody', () => {
    const { list, accepted, answers, send } = setup()
    const before = { signupId: 's1', accepted: true, participantId: 'p1', participantName: 'Anna' }
    accepted.remember(before as Extract<SignupAnswer, { accepted: true }>)

    send({ signupId: 's1', expiresInMs: 30_000 })

    expect(answers).toEqual([before])
    expect(list.getAll()).toEqual([])
  })
})
