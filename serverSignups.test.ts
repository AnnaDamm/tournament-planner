import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSignups, signupTimeoutMs } from './serverSignups'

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

const start = (signups: ReturnType<typeof createSignups>, index: number) =>
  signups.start({
    tournamentId: 't1',
    clientId: `client-${index}`,
    requestId: `request-${index}`,
    name: `Name ${index}`,
    members: [],
    label: undefined,
  })

const create = () =>
  createSignups({ inbox, devices, now: () => time } as unknown as Parameters<
    typeof createSignups
  >[0])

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
})
