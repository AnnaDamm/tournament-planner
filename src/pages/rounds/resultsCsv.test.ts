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
  it('lists sides, numeric game points and numeric results', () => {
    const played = match({
      id: 'm1',
      label: 'M1',
      court: 2,
      group: 'A',
      sets: [
        { a: '21', b: '15' },
        { a: '18', b: '21' },
        { a: '15', b: '10' },
      ],
    })
    const open = match({ id: 'm2', label: 'M2', a: 'c', b: 'a', bracket: 'thirdPlace' })
    const rows = getRows([round(1, [played, open])])
    expect(rows[0]).toEqual([
      'Round',
      'Phase',
      'Group',
      'Bracket',
      'Match',
      'Court',
      'Side A',
      'Side B',
      'Set 1 A',
      'Set 1 B',
      'Set 2 A',
      'Set 2 B',
      'Set 3 A',
      'Set 3 B',
      'Result A',
      'Result B',
      'Walkover',
      'Walkover winner',
    ])
    expect(rows[1]).toEqual([
      1,
      'Main',
      'A',
      '',
      'M1',
      2,
      'Anna',
      '=Ben',
      21,
      15,
      18,
      21,
      15,
      10,
      2,
      1,
      '',
      '',
    ])
    expect(rows[2].slice(0, 8)).toEqual([
      1,
      'Main',
      '',
      'Third place',
      'M2',
      '',
      'Zoë; "Z"',
      'Anna',
    ])
    expect(rows[2].slice(8)).toEqual(['', '', '', '', '', '', '', '', '', ''])
  })

  it('never writes a score or result as an a:b string', () => {
    const rows = getRows([round(1, [match({ sets: [{ a: '21', b: '15' }] })])])
    expect(rows[1].some((cell) => typeof cell === 'string' && /^\d+:\d+$/.test(cell))).toBe(false)
  })

  it('marks a walkover with its winner and the generated result', () => {
    const rows = getRows([round(2, [match({ walkover: 'b' })])])
    const row = rows[1]
    expect(row[row.length - 2]).toBe('yes')
    expect(row[row.length - 1]).toBe('=Ben')
    expect(row[row.length - 4]).toBe(0)
  })

  it('lists the bye of a round', () => {
    const rows = getRows([{ ...round(1, [match({})]), bye: 'c' }])
    expect(rows).toHaveLength(3)
    expect(rows[2].slice(0, 8)).toEqual([1, 'Main', '', '', '', '', 'Zoë; "Z"', 'Bye'])
  })

  it('converts only plain numbers to numbers', () => {
    const rows = getRows([
      round(1, [
        match({
          sets: [
            { a: '-1', b: '1,5' },
            { a: '1e3', b: 'w.o.' },
          ],
        }),
      ]),
    ])
    expect(rows[1].slice(8, 12)).toEqual([-1, 1.5, '1e3', 'w.o.'])
  })

  it('has only the header without matches', () => {
    expect(getRows([])).toHaveLength(1)
  })

  it('escapes formulas and delimiters when serialized', () => {
    const text = serializeCsv(getRows([round(1, [match({ a: 'b', b: 'c' })])]))
    expect(text).toContain('\'=Ben;"Zoë; ""Z"""')
  })
})
