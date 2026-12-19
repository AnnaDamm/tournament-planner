import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  approvalTimeoutMs,
  createSignups,
  maxAwaitingApproval,
  maxSignupsPerAddress,
  signupTimeoutMs,
} from './serverSignups'

const acknowledged: string[][] = []
let pushCount = 0
let time = 0

const inbox = {
  push: () => {
    pushCount += 1
    return `event-${pushCount}`
  },
  acknowledge: (ids: string[]) => {
    acknowledged.push(ids)
  },
}
const devices = {
  pair: () => ({
    device: { deviceId: 'device', keyHash: 'hash' },
    deviceKey: 'key',
    revokedDeviceIds: [],
  }),
}

type Signups = ReturnType<typeof createSignups>
type StartOptions = { address?: string; needsApproval?: boolean; clientId?: string }

const start = (signups: Signups, index: number, options: StartOptions = {}) =>
  signups.start({
    tournamentId: 't1',
    clientId: options.clientId ?? `client-${index}`,
    requestId: `request-${index}`,
    name: `Name ${index}`,
    members: [],
    label: undefined,
    // Every phone has its own address in a Wi-Fi, so the limit per address stays out of the way.
    address: options.address ?? `10.0.0.${index}`,
    needsApproval: options.needsApproval ?? false,
  })

const startedId = (result: ReturnType<typeof start>) => {
  if (result.kind !== 'started') {
    throw new Error(`not started: ${result.reason}`)
  }
  return result.signupId
}

const create = () =>
  createSignups({ inbox, devices, now: () => time } as unknown as Parameters<
    typeof createSignups
  >[0])

const accept = (signups: Signups, signupId: string) =>
  signups.answer({ signupId, accepted: true, participantId: 'p1', participantName: 'Name' }, 'Cup')

beforeEach(() => {
  vi.useFakeTimers()
  acknowledged.length = 0
  pushCount = 0
  time = 0
})

afterEach(() => {
  vi.useRealTimers()
})

describe('sign-ups waiting for the organiser', () => {
  it('takes back what nobody answered by itself, without a phone asking', () => {
    const signups = create()
    start(signups, 1)

    time += signupTimeoutMs + 1
    vi.advanceTimersByTime(5000)

    expect(acknowledged).toEqual([['event-1']])
    signups.stop()
  })

  it('refuses more than 500 open sign-ups as busy', () => {
    const signups = create()
    for (let index = 0; index < 500; index += 1) {
      start(signups, index)
    }

    expect(start(signups, 500)).toEqual({ kind: 'refused', reason: 'busy' })
    signups.stop()
  })

  it('stops the timer', () => {
    const signups = create()
    start(signups, 1)
    signups.stop()

    time += signupTimeoutMs + 1
    vi.advanceTimersByTime(20_000)

    expect(acknowledged).toEqual([])
  })

  it('forgets the event of the organiser once the sign-up is answered', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1))

    accept(signups, signupId)

    expect(acknowledged).toEqual([['event-1']])
    signups.stop()
  })
})

describe('sign-ups waiting for a decision of the organiser', () => {
  it('marks the state as waiting for approval and keeps it past the usual time limit', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1, { needsApproval: true }))

    time += signupTimeoutMs * 10
    vi.advanceTimersByTime(5000)

    expect(signups.find(signupId)).toEqual({ status: 'pending', awaitsApproval: true })
    expect(acknowledged).toEqual([])
    signups.stop()
  })

  it('gives up after the long limit and tells the phone it was not answered', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1, { needsApproval: true }))

    time += approvalTimeoutMs + 1
    vi.advanceTimersByTime(5000)

    expect(signups.find(signupId)).toEqual({ status: 'refused', reason: 'timeout' })
    expect(acknowledged).toEqual([['event-1']])
    signups.stop()
  })

  it('registers the phone when the organiser accepts after a long wait', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1, { needsApproval: true }))

    time += 30 * 60_000
    accept(signups, signupId)

    expect(signups.find(signupId)).toMatchObject({ status: 'registered' })
    signups.stop()
  })

  it('tells the phone when the organiser declines', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1, { needsApproval: true }))

    signups.answer({ signupId, accepted: false, reason: 'declined' }, 'Cup')

    expect(signups.find(signupId)).toEqual({ status: 'refused', reason: 'declined' })
    signups.stop()
  })

  it('does not let a plain sign-up wait for approval', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1))

    expect(signups.find(signupId)).toEqual({ status: 'pending', awaitsApproval: false })
    signups.stop()
  })

  it('bounds the sign-ups that wait for a person', () => {
    const signups = create()
    for (let index = 0; index < maxAwaitingApproval; index += 1) {
      start(signups, index, { needsApproval: true })
    }

    expect(start(signups, 1000, { needsApproval: true })).toEqual({
      kind: 'refused',
      reason: 'busy',
    })
    expect(start(signups, 1001).kind).toBe('started')
    signups.stop()
  })
})

describe('the answer of the organiser', () => {
  it('is applied while the sign-up waits and ignored when repeated', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1))

    expect(accept(signups, signupId)).toBe('applied')
    expect(accept(signups, signupId)).toBe('ignored')
    signups.stop()
  })

  it('is late when the host had given up, but the person is added all the same', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1))
    time += signupTimeoutMs + 1000
    vi.advanceTimersByTime(5000)

    expect(accept(signups, signupId)).toBe('late')
    signups.stop()
  })

  it('is unknown once the host has forgotten the sign-up: accepted after the hour and five minutes', () => {
    const signups = create()
    const signupId = startedId(start(signups, 1, { needsApproval: true }))
    // First the host tells the phone "no answer", and five minutes later it forgets everything.
    time += approvalTimeoutMs + 1000
    vi.advanceTimersByTime(5000)
    time += 6 * 60_000
    vi.advanceTimersByTime(5000)

    expect(accept(signups, signupId)).toBe('unknown')
    signups.stop()
  })

  it('tells the browser of the organiser until when the phone waits', () => {
    const pushed: Array<Record<string, unknown>> = []
    const signups = createSignups({
      inbox: {
        push: (event: Record<string, unknown>) => {
          pushed.push(event)
          return 'event-x'
        },
        acknowledge: () => undefined,
      },
      devices,
      now: () => time,
    } as unknown as Parameters<typeof createSignups>[0])

    start(signups, 1)
    start(signups, 2, { needsApproval: true })

    expect(pushed.map((data) => data.expiresAt)).toEqual([signupTimeoutMs, approvalTimeoutMs])
    signups.stop()
  })
})

describe('the limit per network address', () => {
  it('refuses more people from one address, however many phone identifiers they use', () => {
    const signups = create()
    for (let index = 0; index < maxSignupsPerAddress; index += 1) {
      expect(start(signups, index, { address: '10.1.1.1' }).kind).toBe('started')
    }

    expect(start(signups, 99, { address: '10.1.1.1' })).toEqual({
      kind: 'refused',
      reason: 'address-limit',
    })
    expect(start(signups, 100, { address: '10.1.1.2' }).kind).toBe('started')
    signups.stop()
  })

  it('counts only open sign-ups, so answered people free their place', () => {
    const signups = create()
    const ids = []
    for (let index = 0; index < maxSignupsPerAddress; index += 1) {
      ids.push(startedId(start(signups, index, { address: '10.1.1.1' })))
    }
    expect(start(signups, 98, { address: '10.1.1.1' }).kind).toBe('refused')

    accept(signups, ids[0])

    expect(start(signups, 99, { address: '10.1.1.1' }).kind).toBe('started')
    signups.stop()
  })

  it('counts a declined person no more', () => {
    const signups = create()
    const ids = []
    for (let index = 0; index < maxSignupsPerAddress; index += 1) {
      ids.push(startedId(start(signups, index, { address: '10.1.1.1' })))
    }
    signups.answer({ signupId: ids[0], accepted: false, reason: 'declined' }, 'Cup')

    expect(start(signups, 99, { address: '10.1.1.1' }).kind).toBe('started')
    signups.stop()
  })
})
