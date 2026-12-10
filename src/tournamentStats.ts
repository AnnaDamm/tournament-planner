import { compareRankingParticipants, getRankingParticipants } from './tournament'

export type SortableStat = ReturnType<typeof getRankingParticipants>[number] & {
  played: number
  diff: number
  points: number
  tieBreakerValues?: Record<string, number>
  ratingStrength?: number
}

export type SortValue = (row: SortableStat) => number | string

/** The value a column sorts by: its sortValue, otherwise the row field named like the column. */
const getSortValue = (sort: string, sortValues: Record<string, SortValue>): SortValue =>
  sortValues[sort] ?? ((row) => Number(row[sort as keyof typeof row]))

/** Sorting by rating keeps unrated participants at the end, whichever way it sorts. */
const compareUnratedLast = (sort: string, a: SortableStat, b: SortableStat) => {
  const firstUnrated = a.rating === undefined
  const secondUnrated = b.rating === undefined
  if (sort !== 'rating' || firstUnrated === secondUnrated) {
    return 0
  }
  return firstUnrated ? 1 : -1
}

export const sortStats = <Stat extends SortableStat>(
  stats: Stat[],
  sort: string,
  desc: boolean,
  sortValues: Record<string, SortValue> = {},
) => {
  const value = getSortValue(sort, sortValues)
  return stats.toSorted((a: Stat, b: Stat) => {
    if (sort === 'position') {
      return compareRankingParticipants(a, b)
    }
    const unratedOrder = compareUnratedLast(sort, a, b)
    if (unratedOrder !== 0) {
      return unratedOrder
    }
    const first = sort === 'name' ? a.name : value(a)
    const second = sort === 'name' ? b.name : value(b)
    const primaryValue =
      typeof first === 'string' || typeof second === 'string'
        ? String(first).localeCompare(String(second))
        : first - second
    if (primaryValue !== 0) {
      return (desc ? -1 : 1) * primaryValue
    }
    if (sort === 'wins') {
      return compareRankingParticipants(a, b)
    }
    return a.name.localeCompare(b.name)
  })
}
