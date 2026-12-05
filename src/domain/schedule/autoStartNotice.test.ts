import { describe, expect, it } from 'vitest'
import type { Round } from '../../tournamentTypes'
import { getAutoStartKind, getPendingAutoStart } from './autoStartNotice'

const round = (startedAt?: string) => ({ startedAt }) as Round

describe('getPendingAutoStart', () => {
  it('returns the scheduled start while no round has started', () => {
    expect(getPendingAutoStart('2026-12-05T18:00', [])).toBe('2026-12-05T18:00')
    expect(getPendingAutoStart('2026-12-05T18:00', [round()])).toBe('2026-12-05T18:00')
  })

  it('returns null once a round has started', () => {
    expect(getPendingAutoStart('2026-12-05T18:00', [round(), round('2026-12-05T18:01')])).toBeNull()
  })

  it('returns null without a usable scheduled start', () => {
    expect(getPendingAutoStart('', [])).toBeNull()
    expect(getPendingAutoStart('not a date', [])).toBeNull()
  })
})

describe('getAutoStartKind', () => {
  const now = new Date(2026, 11, 5, 12, 0)

  it('is waiting for participants once the scheduled time has passed', () => {
    expect(getAutoStartKind('2026-12-05T11:00', now)).toBe('waiting')
    expect(getAutoStartKind('2026-12-05T12:00', now)).toBe('waiting')
  })

  it('is today for a later time on the same day', () => {
    expect(getAutoStartKind('2026-12-05T18:00', now)).toBe('today')
  })

  it('is later when the start is on another day', () => {
    expect(getAutoStartKind('2026-12-06T09:00', now)).toBe('later')
  })
})
