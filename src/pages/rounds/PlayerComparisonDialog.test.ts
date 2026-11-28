import { describe, expect, it } from 'vitest'
import { createDefaultSettingsParts } from '../../domain/defaults'
import { createEvaluationContext } from '../../domain/evaluation'
import type { Round } from '../../domain/types'
import { getDirectStats } from './PlayerComparisonDialog'

describe('getDirectStats', () => {
  it('counts a draw for both sides instead of a win or loss', () => {
    const parts = createDefaultSettingsParts()
    const ctx = createEvaluationContext({
      ...parts,
      scoring: { ...parts.scoring, sport: 'football' },
    })
    const round: Round = {
      number: 1,
      phaseId: parts.phases[0].id,
      format: { winningGames: 1 },
      matches: [{ id: 'm', a: 'A', b: 'B', scoreA: '2', scoreB: '2', sets: [{ a: '2', b: '2' }] }],
    }
    const [first, second] = getDirectStats(ctx, 'A', 'B', [round])
    expect([first.played, first.draws, first.wins, first.losses]).toEqual([1, 1, 0, 0])
    expect([second.played, second.draws, second.wins, second.losses]).toEqual([1, 1, 0, 0])
  })
})
