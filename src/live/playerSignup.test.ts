import { describe, expect, it } from 'vitest'
import { checkLateSignup, signUp, storeRegistration, type SignupServices } from './playerSignup'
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
