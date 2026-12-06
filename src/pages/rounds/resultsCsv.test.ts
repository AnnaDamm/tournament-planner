import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../../domain/snapshot'
import { createEvaluationContext } from '../../domain/evaluation'
import { serializeCsv } from '../../domain/csv/csv'
import type { Match, Round } from '../../domain/types'
import { getResultsCsvRows } from './resultsCsv'

const snapshot = createEmptyTournamentSnapshot()
const phase = { ...snapshot.phases[0], name: 'Main' }
const ctx = createEvaluationContext({ ...snapshot, phases: [phase] })
const names: Record<string, string> = { a: 'Anna', b: '=Ben', c: 'Zoë; "Z"' }
const labels = {
  name: (id: string) => names[id] ?? '?',
  matchLabel: (id: string) => id,
}

const match = (extra: Partial<Match>): Match => ({
  id: 'm1',
  a: 'a',
  b: 'b',
  scoreA: '',
  scoreB: '',
  ...extra,
})

const round = (number: number, matches: Match[]): Round => ({
  number,
  phaseId: phase.id,
  format: { winningGames: 2 },
  matches,
})

const getRows = (rounds: Round[]) =>
  getResultsCsvRows({ rounds, phases: [phase], ctx, labels, gameLabel: 'Set' })

describe('getResultsCsvRows', () => {
  it('lists round, phase, court, sides, games, result and walkover', () => {
    const played = match({
      id: 'm1',
      label: 'M1',
      court: 2,
      sets: [
        { a: '21', b: '15' },
        { a: '18', b: '21' },
        { a: '15', b: '10' },
      ],
    })
    const open = match({ id: 'm2', label: 'M2', a: 'c', b: 'a' })
    const rows = getRows([round(1, [played, open])])
    expect(rows[0].slice(0, 6)).toEqual(['Round', 'Phase', 'Match', 'Court', 'Side A', 'Side B'])
    expect(rows[0].slice(6)).toEqual(['Set 1', 'Set 2', 'Set 3', 'Result', 'Walkover'])
    expect(rows[1]).toEqual([
      1,
      'Main',
      'M1',
      2,
      'Anna',
      '=Ben',
      '21:15',
      '18:21',
      '15:10',
      '2:1',
      '',
    ])
    expect(rows[2]).toEqual([1, 'Main', 'M2', '', 'Zoë; "Z"', 'Anna', '', '', '', '', ''])
  })

  it('marks a walkover with the generated result', () => {
    const rows = getRows([round(2, [match({ walkover: 'a' })])])
    const last = rows[1].length - 1
    expect(rows[1][last]).toBe('yes')
    expect(String(rows[1][last - 1])).toMatch(/^\d+:0$/)
  })

  it('has only the header without matches', () => {
    expect(getRows([])).toHaveLength(1)
  })

  it('escapes formulas and delimiters when serialized', () => {
    const text = serializeCsv(getRows([round(1, [match({ a: 'b', b: 'c' })])]))
    expect(text).toContain('\'=Ben;"Zoë; ""Z"""')
  })
})
