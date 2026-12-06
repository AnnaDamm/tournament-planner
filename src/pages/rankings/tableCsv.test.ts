import { describe, expect, it } from 'vitest'
import { rankingColumns, type RankingRow } from './columns'
import { getTableCsvRows } from './tableCsv'

const row = (extra: Partial<RankingRow>): RankingRow => ({
  id: 'p1',
  name: 'Anna',
  wins: 2,
  draws: 0,
  matchPoints: 2,
  losses: 1,
  scored: 50,
  conceded: 40,
  diff: 10,
  points: 2,
  setsWon: 5,
  setsLost: 3,
  played: 3,
  position: 1,
  tieBreakerValues: { buchholz: 4.5 },
  ...extra,
})

const term = (key: string) => key
const pick = (...ids: string[]) => rankingColumns.filter((column) => ids.includes(column.id))

describe('getTableCsvRows', () => {
  it('writes the header and one row per participant in the shown order', () => {
    const rows = getTableCsvRows({
      sorted: [row({}), row({ id: 'p2', name: 'Ben', position: 2, wins: 1, played: 2 })],
      columns: pick('wins', 'played', 'setsWon', 'buchholz'),
      participantLabel: 'Players',
      term,
    })
    expect(rows[0]).toHaveLength(6)
    expect(rows[1]).toEqual([1, 'Anna', 2, 3, '5:3 (+2)', 4.5])
    expect(rows[2]).toEqual([2, 'Ben', 1, 2, '5:3 (+2)', 4.5])
  })

  it('exports the rating as a number and empty for unrated participants', () => {
    const rows = getTableCsvRows({
      sorted: [row({ rating: 1850 }), row({ id: 'p2', name: 'Ben', position: 2 })],
      columns: pick('rating'),
      participantLabel: 'Players',
      term,
    })
    expect(rows[0][2]).toBe('Rating')
    expect(rows[1][2]).toBe(1850)
    expect(rows[2][2]).toBe('')
  })

  it('has only the header for an empty table', () => {
    expect(
      getTableCsvRows({ sorted: [], columns: [], participantLabel: 'Teams', term }),
    ).toHaveLength(1)
  })

  it('writes the members of teams as text', () => {
    const rows = getTableCsvRows({
      sorted: [
        row({
          members: [
            { id: 'm1', name: 'Anna' },
            { id: 'm2', name: 'Ben' },
          ],
        }),
      ],
      columns: pick('members'),
      participantLabel: 'Teams',
      term,
    })
    expect(rows[1].slice(2)).toEqual(['Anna, Ben'])
  })
})
