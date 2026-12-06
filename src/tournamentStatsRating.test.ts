import { describe, expect, it } from 'vitest'
import { sortStats, type SortableStat } from './tournamentStats'

const stat = (name: string, rating: number | undefined, ratingStrength: number) =>
  ({ id: name, name, rating, ratingStrength }) as unknown as SortableStat

const stats = [stat('A', undefined, 0), stat('B', 1500, 1500), stat('C', 1900, 1900)]
const sortValues = { rating: (row: SortableStat) => row.ratingStrength ?? 0 }
const names = (sorted: SortableStat[]) => sorted.map((item) => item.name)

describe('sorting by rating', () => {
  it('keeps unrated participants last in both directions', () => {
    expect(names(sortStats(stats, 'rating', true, sortValues))).toEqual(['C', 'B', 'A'])
    expect(names(sortStats(stats, 'rating', false, sortValues))).toEqual(['B', 'C', 'A'])
  })
})
