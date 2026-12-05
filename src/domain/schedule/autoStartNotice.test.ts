import { describe, expect, it } from 'vitest'
import type { Round } from '../../tournamentTypes'
import { getPendingAutoStart } from './autoStartNotice'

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
