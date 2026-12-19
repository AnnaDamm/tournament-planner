import { describe, expect, it } from 'vitest'
import {
  checkLateSignup,
  resumeSignup,
  signUp,
  storeRegistration,
  type SignupServices,
} from './playerSignup'
import { createWaitingSignup } from './waitingSignup'
import type { PlayerRegistration } from './playerSession'
import type { SignupStatusAnswer } from './signupApi'

const registration: PlayerRegistration = {
  tournamentId: 't1',
  participantId: 'p1',
  deviceId: 'd1',
  deviceKey: 'k1',
  tournamentName: 'Cup',
  participantName: 'Anna',
}

const body = { tournamentId: 't1', clientId: 'c', requestId: 'r', name: 'Anna', members: [] }

const setup = (answers: SignupStatusAnswer[]) => {
  const saved: PlayerRegistration[] = []
  let time = 0
  const services = {
    api: {
      pair: () => Promise.reject(new Error('unused')),
      unpair: () => Promise.resolve(true),
      startSignup: () => Promise.resolve({ kind: 'started' as const, signupId: 's1' }),
      signupStatus: () =>
        Promise.resolve(answers.shift() ?? { kind: 'pending' as const, awaitsApproval: false }),
    },
    store: {
      list: () => [],
      save: (item: PlayerRegistration) => {
        saved.push(item)
        return true
      },
    },
    wait: (delayMs: number) => {
      time += delayMs
      return Promise.resolve()
    },
    now: () => time,
  } as unknown as SignupServices
  return { services, saved }
}

describe('signing up on the phone', () => {
  it('waits for the organiser and keeps the registration', async () => {
    const { services, saved } = setup([
      { kind: 'pending', awaitsApproval: false },
      { kind: 'registered', registration },
    ])

    const result = await signUp(services, body)

    expect(result).toEqual({ kind: 'registered', isStored: true, participantName: 'Anna' })
    expect(saved).toEqual([registration])
  })

  it('reports a refusal of the organiser', async () => {
    const { services, saved } = setup([{ kind: 'refused', reason: 'duplicate' }])

    expect(await signUp(services, body)).toEqual({ kind: 'duplicate' })
    expect(saved).toEqual([])
  })

  it('gives up when the host forgot the sign-up', async () => {
    const { services } = setup([{ kind: 'unknown' }])

    expect(await signUp(services, body)).toEqual({ kind: 'timeout', signupId: 's1' })
  })

  it('gives up after several failed polls', async () => {
    const { services } = setup(Array.from({ length: 5 }, () => ({ kind: 'unreachable' as const })))

    expect(await signUp(services, body)).toEqual({ kind: 'unreachable', signupId: 's1' })
  })

  it('stops waiting when the organiser never answers', async () => {
    const { services } = setup([])

    expect(await signUp(services, body)).toEqual({ kind: 'timeout', signupId: 's1' })
  })

  it('hands out the id of a sign-up that timed out, so a late answer can be found', async () => {
    const { services } = setup([{ kind: 'refused', reason: 'timeout' }])

    expect(await signUp(services, body)).toEqual({ kind: 'timeout', signupId: 's1' })
  })

  it('finds an answer that came after the time ran out, without storing it yet', async () => {
    const { services, saved } = setup([{ kind: 'registered', registration }])

    expect(await checkLateSignup(services, 's1')).toEqual(registration)
    expect(saved).toEqual([])

    expect(storeRegistration(services, registration)).toEqual({
      kind: 'registered',
      isStored: true,
      participantName: 'Anna',
    })
    expect(saved).toEqual([registration])
  })

  it('finds nothing while there is no answer', async () => {
    const { services, saved } = setup([{ kind: 'refused', reason: 'timeout' }])

    expect(await checkLateSignup(services, 's1')).toBeNull()
    expect(saved).toEqual([])
  })
})

describe('signing up when the organiser has to confirm', () => {
  const waiting = { kind: 'pending' as const, awaitsApproval: true }

  it('tells once that it waits, and waits far longer than the usual limit', async () => {
    const answers: SignupStatusAnswer[] = Array.from({ length: 100 }, () => waiting)
    answers.push({ kind: 'registered', registration })
    const { services } = setup(answers)
    let announced = 0

    const result = await signUp(services, body, { onAwaitingApproval: () => (announced += 1) })

    expect(result).toEqual({ kind: 'registered', isStored: true, participantName: 'Anna' })
    expect(announced).toBe(1)
  })

  it('reports a decline as a refusal', async () => {
    const { services, saved } = setup([waiting, { kind: 'refused', reason: 'declined' }])

    expect(await signUp(services, body)).toEqual({ kind: 'declined' })
    expect(saved).toEqual([])
  })

  it('bears a short outage of the network while it waits', async () => {
    const outage = Array.from({ length: 10 }, () => ({ kind: 'unreachable' as const }))
    const { services } = setup([waiting, ...outage, { kind: 'registered', registration }])

    const result = await signUp(services, body)

    expect(result).toMatchObject({ kind: 'registered' })
  })

  it('gives up after the host would have forgotten the sign-up', async () => {
    const { services } = setup(Array.from({ length: 5000 }, () => waiting))

    expect(await signUp(services, body)).toEqual({ kind: 'timeout', signupId: 's1' })
  })
})

const memoryStorage = () => {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  } as Storage
}

describe('a phone that reloads while it waits', () => {
  // Every test gets its own storage, so none depends on what another one has left behind.
  const withMemory = (answers: SignupStatusAnswer[]) => {
    const { services, saved } = setup(answers)
    const storage = memoryStorage()
    const waiting = createWaitingSignup(
      () => storage,
      () => services.now(),
    )
    return { services: { ...services, waiting }, saved, waiting, storage }
  }

  it('remembers the sign-up while it waits and forgets it with the answer', async () => {
    const { services, waiting } = withMemory([
      { kind: 'pending', awaitsApproval: true },
      { kind: 'registered', registration },
    ])
    const pending = signUp(services, body)
    // The host takes the sign-up first.
    await Promise.resolve()
    await Promise.resolve()

    expect(waiting.find('t1')).toBe('s1')
    await pending

    expect(waiting.find('t1')).toBeNull()
  })

  it('waits on for the same sign-up instead of signing up again', async () => {
    const { services, waiting, saved } = withMemory([{ kind: 'registered', registration }])
    waiting.save('t1', 's1')

    const result = await resumeSignup(services, 't1')

    expect(result).toEqual({ kind: 'registered', isStored: true, participantName: 'Anna' })
    expect(saved).toEqual([registration])
    expect(waiting.find('t1')).toBeNull()
  })

  it('keeps waiting after a reload when the host could not be reached', async () => {
    const outage = Array.from({ length: 5 }, () => ({ kind: 'unreachable' as const }))
    const { services, waiting } = withMemory(outage)
    waiting.save('t1', 's1')

    expect(await resumeSignup(services, 't1')).toEqual({ kind: 'unreachable', signupId: 's1' })

    expect(waiting.find('t1')).toBe('s1')
  })

  it('keeps the sign-up when the wait is stopped, so the next wait can take it up', async () => {
    const { services, waiting } = withMemory([{ kind: 'pending', awaitsApproval: true }])
    waiting.save('t1', 's1')
    const controller = new AbortController()
    controller.abort()

    await resumeSignup(services, 't1', { signal: controller.signal })

    expect(waiting.find('t1')).toBe('s1')
  })

  it('has nothing to resume for another tournament or a refused sign-up', async () => {
    const { services, waiting } = withMemory([{ kind: 'refused', reason: 'declined' }])
    waiting.save('t1', 's1')

    expect(resumeSignup(services, 'other')).toBeNull()
    expect(await resumeSignup(services, 't1')).toEqual({ kind: 'declined' })
    expect(resumeSignup(services, 't1')).toBeNull()
  })
})

describe('the remembered sign-ups of a phone', () => {
  const minute = 60_000

  it('are forgotten when the host cannot be keeping them any more', () => {
    const storage = memoryStorage()
    const at = (time: number) =>
      createWaitingSignup(
        () => storage,
        () => time,
      )
    at(0).save('t1', 's1')

    expect(at(65 * minute).find('t1')).toBe('s1')
    expect(at(67 * minute).find('t1')).toBeNull()
  })

  it('are kept per tournament, so one tournament never clears another', () => {
    const storage = memoryStorage()
    const waiting = createWaitingSignup(
      () => storage,
      () => 0,
    )
    waiting.save('t1', 's1')
    waiting.save('t2', 's2')

    waiting.clear('t1')

    expect(waiting.find('t1')).toBeNull()
    expect(waiting.find('t2')).toBe('s2')
  })

  it('still read the single entry of an earlier version, for its own tournament only', () => {
    const storage = memoryStorage()
    const entry = { tournamentId: 't1', signupId: 'old', startedAt: 0 }
    storage.setItem('tourny-signup-waiting', JSON.stringify(entry))
    const waiting = createWaitingSignup(
      () => storage,
      () => 1000,
    )

    expect(waiting.find('t2')).toBeNull()
    expect(waiting.find('t1')).toBe('old')
    waiting.clear('t2')
    expect(waiting.find('t1')).toBe('old')
    waiting.clear('t1')
    expect(waiting.find('t1')).toBeNull()
  })
})
