import { describe, expect, it } from 'vitest'
import { avoidSameGroupPairings, type Seeded } from './crossSeed'
import { getStandardSeedOrder, nextPowerOfTwo } from '../elimination/seeding'

const seed = (id: string, tier: number): Seeded => ({ id, group: id[0], tier })
const ids = (seeds: Seeded[]) => seeds.map((item) => item.id)

/** First-round pairings of a standard bracket as lists of ids. */
const pairings = (seeds: Seeded[]) => {
  const order = getStandardSeedOrder(nextPowerOfTwo(seeds.length))
  const result: string[][] = []
  for (let slot = 0; slot < order.length; slot += 2) {
    const pair = [seeds[order[slot] - 1], seeds[order[slot + 1] - 1]].filter(Boolean)
    result.push(ids(pair))
  }
  return result
}
const conflicts = (seeds: Seeded[]) =>
  pairings(seeds).filter((pair) => pair.length === 2 && pair[0][0] === pair[1][0]).length

describe('avoidSameGroupPairings', () => {
  it('returns an empty or single list unchanged', () => {
    expect(avoidSameGroupPairings([])).toEqual([])
    expect(ids(avoidSameGroupPairings([seed('A1', 0)]))).toEqual(['A1'])
  })

  it('keeps the order when nobody meets a group member in round one', () => {
    const seeds = [seed('A1', 0), seed('B1', 0), seed('A2', 1), seed('B2', 1)]
    expect(conflicts(seeds)).toBe(0)
    expect(ids(avoidSameGroupPairings(seeds))).toEqual(['A1', 'B1', 'A2', 'B2'])
  })

  it('does not mutate its input', () => {
    const seeds = [seed('A1', 0), seed('B1', 0), seed('B2', 1), seed('A2', 1)]
    const copy = [...seeds]
    avoidSameGroupPairings(seeds)
    expect(seeds).toEqual(copy)
  })

  it('swaps participants of one tier to separate members of a group', () => {
    const seeds = [seed('A1', 0), seed('B1', 0), seed('B2', 1), seed('A2', 1)]
    expect(conflicts(seeds)).toBe(2)
    const result = avoidSameGroupPairings(seeds)
    expect(conflicts(result)).toBe(0)
    expect(result.map((item) => item.tier)).toEqual([0, 0, 1, 1])
  })

  it('never moves a participant to another tier', () => {
    const seeds = [
      seed('A1', 0),
      seed('B1', 0),
      seed('C1', 0),
      seed('D1', 0),
      seed('D2', 1),
      seed('C2', 1),
      seed('B2', 1),
      seed('A2', 1),
    ]
    const result = avoidSameGroupPairings(seeds)
    expect(result.map((item) => item.tier)).toEqual(seeds.map((item) => item.tier))
    expect([...ids(result)].sort()).toEqual([...ids(seeds)].sort())
    expect(conflicts(result)).toBeLessThanOrEqual(conflicts(seeds))
    expect(conflicts(result)).toBe(0)
  })

  it('never makes the number of conflicts worse', () => {
    const seeds = ['A', 'B', 'C', 'D'].flatMap((group) => [
      seed(`${group}1`, 0),
      seed(`${group}2`, 1),
    ])
    const result = avoidSameGroupPairings(seeds)
    expect(conflicts(result)).toBeLessThanOrEqual(conflicts(seeds))
  })

  it('leaves unavoidable conflicts alone and terminates', () => {
    // Different tiers cannot be swapped: A1 and A2 stay in their slots and meet in round one.
    const seeds = [seed('A1', 0), seed('A2', 1)]
    expect(ids(avoidSameGroupPairings(seeds))).toEqual(['A1', 'A2'])
    // Everybody from one group: nothing can improve.
    const single = [seed('A1', 0), seed('A2', 0), seed('A3', 0), seed('A4', 0)]
    expect(ids(avoidSameGroupPairings(single))).toEqual(['A1', 'A2', 'A3', 'A4'])
  })

  it('handles a number of seeds that is not a power of two (byes)', () => {
    const seeds = [seed('A1', 0), seed('B1', 0), seed('B2', 1), seed('A2', 1), seed('C1', 2)]
    const result = avoidSameGroupPairings(seeds)
    expect(result).toHaveLength(5)
    expect(conflicts(result)).toBeLessThanOrEqual(conflicts(seeds))
  })
})
