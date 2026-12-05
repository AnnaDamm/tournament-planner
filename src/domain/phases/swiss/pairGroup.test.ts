import { describe, expect, it } from 'vitest'
import type { Round } from '../../types'
import { PAIR_GROUP_NODE_BUDGET, pairGroup } from './pairGroup'

const roundOf = (number: number, pairs: Array<[string, string]>): Round => ({
  number,
  phaseId: 'phase-1',
  format: { winningGames: 1 },
  matches: pairs.map(([a, b], index) => ({
    id: `r${number}-${index}`,
    a,
    b,
    scoreA: '',
    scoreB: '',
    sets: [],
  })),
})

const makeIds = (count: number) => Array.from({ length: count }, (_, index) => `p${index + 1}`)

/** Round-robin by the circle method: round k pairs every player with a distinct opponent. */
const circleRounds = (ids: string[], roundCount: number) =>
  Array.from({ length: roundCount }, (_, roundIndex) => {
    const others = ids.slice(1)
    const rotated = others.map((_, index) => others[(index + roundIndex) % others.length])
    const circle = [ids[0], ...rotated]
    const half = circle.length / 2
    const pairs = Array.from({ length: half }, (__, index): [string, string] => [
      circle[index],
      circle[circle.length - 1 - index],
    ])
    return roundOf(roundIndex + 1, pairs)
  })

const countRematches = (pairs: Array<[string, string]>, rounds: Round[]) => {
  const played = new Set(
    rounds.flatMap((round) => round.matches.map((match) => [match.a, match.b].sort().join('|'))),
  )
  return pairs.filter((pair) => played.has([...pair].sort().join('|'))).length
}

const sortedIds = (pairs: Array<[string, string]>) => pairs.flat().sort()

describe('pairGroup', () => {
  it('finds a rematch-free pairing when one exists', () => {
    const ids = makeIds(64)
    const rounds = circleRounds(ids, 10)
    const pairs = pairGroup(ids, rounds)
    expect(pairs).toHaveLength(32)
    expect(sortedIds(pairs)).toEqual([...ids].sort())
    expect(countRematches(pairs, rounds)).toBe(0)
  })

  it('returns quickly when the bottom player has played everybody (no rematch-free pairing)', () => {
    const ids = makeIds(64)
    const rounds = circleRounds(ids, 63)
    const started = performance.now()
    const pairs = pairGroup(ids, rounds)
    expect(performance.now() - started).toBeLessThan(1000)
    expect(sortedIds(pairs)).toEqual([...ids].sort())
    expect(countRematches(pairs, rounds)).toBe(32)
  })

  it('stays fast when only the last player is blocked and the rest is nearly saturated', () => {
    const ids = makeIds(64)
    const rounds = circleRounds(ids, 60)
    const blocked = ids.filter((id) => id !== 'p64').map((id): [string, string] => ['p64', id])
    const allRounds = [...rounds, ...blocked.map((pair, index) => roundOf(100 + index, [pair]))]
    const started = performance.now()
    const pairs = pairGroup(ids, allRounds)
    expect(performance.now() - started).toBeLessThan(1000)
    expect(sortedIds(pairs)).toEqual([...ids].sort())
    expect(countRematches(pairs, allRounds)).toBeGreaterThanOrEqual(1)
  })

  it('handles small groups and the empty group', () => {
    expect(pairGroup([], [])).toEqual([])
    expect(pairGroup(['p1', 'p2'], [])).toHaveLength(1)
  })

  it('falls back to the fewest rematches found when the budget is exhausted', () => {
    const ids = makeIds(8)
    // p1 has played p2..p8 -> exactly one rematch is unavoidable.
    const rounds = [
      roundOf(
        1,
        ids.slice(1).map((id): [string, string] => ['p1', id]),
      ),
    ]
    const pairs = pairGroup(ids, rounds)
    expect(countRematches(pairs, rounds)).toBe(1)
    const tiny = pairGroup(ids, rounds, 1)
    expect(sortedIds(tiny)).toEqual([...ids].sort())
    expect(countRematches(tiny, rounds)).toBeGreaterThanOrEqual(1)
  })

  it('rejects odd group sizes', () => {
    expect(() => pairGroup(['p1', 'p2', 'p3'], [])).toThrow()
  })

  it('documents a positive node budget', () => {
    expect(PAIR_GROUP_NODE_BUDGET).toBeGreaterThan(0)
  })
})
