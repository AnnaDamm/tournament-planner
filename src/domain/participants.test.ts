import { describe, expect, it } from 'vitest'
import { canDeleteParticipant, isParticipantInRounds } from './participants'
import type { Round } from './types'

const round = (over: Partial<Round>): Round => ({
  number: 1,
  phaseId: 'p',
  format: { winningGames: 2 },
  matches: [],
  ...over,
})
const match = { id: 'm1', a: 'a', b: 'b', scoreA: '', scoreB: '' }

describe('canDeleteParticipant', () => {
  it('allows deletion before any round exists', () => {
    expect(canDeleteParticipant([], 'a')).toBe(true)
  })

  it('refuses participants in a planned match', () => {
    expect(canDeleteParticipant([round({ matches: [match] })], 'a')).toBe(false)
    expect(canDeleteParticipant([round({ matches: [match] })], 'c')).toBe(true)
  })

  it('refuses byes, rests and drawn lineups', () => {
    expect(isParticipantInRounds([round({ bye: 'c' })], 'c')).toBe(true)
    expect(isParticipantInRounds([round({ rest: ['d'] })], 'd')).toBe(true)
    expect(
      isParticipantInRounds([round({ matches: [{ ...match, lineupA: ['x', 'y'] }] })], 'y'),
    ).toBe(true)
  })

  it('looks at every round', () => {
    expect(canDeleteParticipant([round({}), round({ number: 2, matches: [match] })], 'b')).toBe(
      false,
    )
  })
})
