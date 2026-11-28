import { describe, expect, it } from 'vitest'
import { getScoringRules } from '../domain/scoring/registry'
import type { MatchFormat, Round } from '../domain/types'
import { getByeHistory } from './byeCredit'

const round = (format: MatchFormat): Round => ({ number: 1, phaseId: 'p', format, matches: [] })
const ctx = (rules: Parameters<typeof getScoringRules>[0], defaultFormat: MatchFormat) => ({
  rules: getScoringRules(rules),
  defaultFormat,
})

describe('getByeHistory', () => {
  it('matches the table credit of the active rules', () => {
    const sets = ctx('sets', { winningGames: 2, gamePoints: 21 })
    expect(getByeHistory(round({ winningGames: 2 }), sets)).toEqual({
      sets: { own: 2, opponent: 0 },
      score: [
        { own: 21, opponent: 0 },
        { own: 21, opponent: 0 },
      ],
    })
    expect(getByeHistory(round({ winningGames: 1, fixedGames: 2 }), sets).sets.own).toBe(2)
  })

  it('has no scores for football and eSports points', () => {
    expect(
      getByeHistory(round({ winningGames: 1 }), ctx('singleScore', { winningGames: 1 })),
    ).toEqual({
      sets: { own: 0, opponent: 0 },
      score: [],
    })
    expect(
      getByeHistory(round({ winningGames: 2 }), ctx('gamesOnly', { winningGames: 2 })),
    ).toEqual({
      sets: { own: 2, opponent: 0 },
      score: [],
    })
  })
})
