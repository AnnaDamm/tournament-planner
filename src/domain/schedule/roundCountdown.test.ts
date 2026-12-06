import { describe, expect, it } from 'vitest'
import {
  addRoundExtraMinutes,
  formatCountdown,
  getCountdownThreshold,
  getRemainingMs,
  getThresholdToAnnounce,
} from './roundCountdown'
import type { Round } from '../types'

const startedAt = '2026-12-06T10:00:00.000Z'
const startMs = new Date(startedAt).getTime()
const minute = 60_000

describe('getRemainingMs', () => {
  it('counts down from the limit after the start', () => {
    const remaining = getRemainingMs({
      round: { startedAt },
      limitMinutes: 20,
      now: startMs + 5 * minute,
    })
    expect(remaining).toBe(15 * minute)
  })

  it('goes negative once the time is up', () => {
    const remaining = getRemainingMs({
      round: { startedAt },
      limitMinutes: 10,
      now: startMs + 12 * minute,
    })
    expect(remaining).toBe(-2 * minute)
  })

  it('adds the extra minutes of the round', () => {
    const remaining = getRemainingMs({
      round: { startedAt, extraMinutes: 5 },
      limitMinutes: 10,
      now: startMs + 12 * minute,
    })
    expect(remaining).toBe(3 * minute)
  })

  it('is null without a limit or before the start', () => {
    expect(
      getRemainingMs({ round: { startedAt }, limitMinutes: undefined, now: startMs }),
    ).toBeNull()
    expect(getRemainingMs({ round: {}, limitMinutes: 10, now: startMs })).toBeNull()
    expect(
      getRemainingMs({ round: { startedAt: 'nope' }, limitMinutes: 10, now: startMs }),
    ).toBeNull()
  })

  it('never shows more than the limit when the viewer clock is behind', () => {
    const remaining = getRemainingMs({
      round: { startedAt },
      limitMinutes: 10,
      now: startMs - 3 * minute,
    })
    expect(remaining).toBe(10 * minute)
  })
})

describe('formatCountdown', () => {
  it('rounds the time left up to whole seconds', () => {
    expect(formatCountdown(65_000)).toBe('01:05')
    expect(formatCountdown(64_100)).toBe('01:05')
    expect(formatCountdown(500)).toBe('00:01')
  })

  it('counts the overtime up', () => {
    expect(formatCountdown(0)).toBe('00:00')
    expect(formatCountdown(-1500)).toBe('00:01')
    expect(formatCountdown(-135_000)).toBe('02:15')
  })

  it('shows more than 59 minutes as minutes', () => {
    expect(formatCountdown(90 * minute)).toBe('90:00')
  })
})

describe('getCountdownThreshold', () => {
  it('reaches the thresholds at five minutes, one minute and zero', () => {
    expect(getCountdownThreshold(5 * minute + 1)).toBeNull()
    expect(getCountdownThreshold(5 * minute)).toBe('fiveMinutes')
    expect(getCountdownThreshold(minute + 1)).toBe('fiveMinutes')
    expect(getCountdownThreshold(minute)).toBe('oneMinute')
    expect(getCountdownThreshold(1)).toBe('oneMinute')
    expect(getCountdownThreshold(0)).toBe('expired')
    expect(getCountdownThreshold(-minute)).toBe('expired')
  })
})

describe('getThresholdToAnnounce', () => {
  it('announces a stricter threshold once', () => {
    expect(getThresholdToAnnounce(null, 'fiveMinutes')).toBe('fiveMinutes')
    expect(getThresholdToAnnounce('fiveMinutes', 'oneMinute')).toBe('oneMinute')
    expect(getThresholdToAnnounce('oneMinute', 'expired')).toBe('expired')
  })

  it('stays silent when nothing changed or the time was extended', () => {
    expect(getThresholdToAnnounce('oneMinute', 'oneMinute')).toBeNull()
    expect(getThresholdToAnnounce('expired', 'fiveMinutes')).toBeNull()
    expect(getThresholdToAnnounce('fiveMinutes', null)).toBeNull()
    expect(getThresholdToAnnounce(null, null)).toBeNull()
  })

  it('announces the threshold again after an extension ran out', () => {
    expect(getThresholdToAnnounce(getCountdownThreshold(4 * minute), 'expired')).toBe('expired')
  })
})

describe('addRoundExtraMinutes', () => {
  const rounds = [{ number: 1 }, { number: 2, extraMinutes: 5 }] as Round[]

  it('extends only the chosen round', () => {
    const next = addRoundExtraMinutes(rounds, 2, 5)
    expect(next[0]).toBe(rounds[0])
    expect(next[1].extraMinutes).toBe(10)
    expect(addRoundExtraMinutes(rounds, 1, 5)[0].extraMinutes).toBe(5)
  })

  it('caps the extra time at one day', () => {
    expect(addRoundExtraMinutes(rounds, 2, 999_999)[1].extraMinutes).toBe(24 * 60)
  })
})
