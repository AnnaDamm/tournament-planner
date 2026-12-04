import { getStandardSeedOrder, nextPowerOfTwo } from '../elimination/seeding'

export type Seeded = { id: string; group: string; tier: number }

/** The number of first-round pairings of a standard bracket whose two seeds share a group. */
const countConflicts = (seeds: Seeded[]) => {
  const size = nextPowerOfTwo(seeds.length)
  const order = getStandardSeedOrder(size)
  let conflicts = 0
  for (let slot = 0; slot < size; slot += 2) {
    const first = seeds[order[slot] - 1]
    const second = seeds[order[slot + 1] - 1]
    if (first && second && first.group === second.group) {
      conflicts += 1
    }
  }
  return conflicts
}

/**
 * Keeps the seed order but swaps participants of the same rank tier (all group winners, all
 * runners-up ...) while that avoids first-round matches between members of one group.
 */
export const avoidSameGroupPairings = (seeds: Seeded[]): Seeded[] => {
  const result = [...seeds]
  let best = countConflicts(result)
  let improved = best > 0
  while (improved) {
    improved = false
    for (let first = 0; first < result.length && best > 0; first += 1) {
      for (let second = first + 1; second < result.length; second += 1) {
        if (result[first].tier !== result[second].tier) {
          continue
        }
        ;[result[first], result[second]] = [result[second], result[first]]
        const conflicts = countConflicts(result)
        if (conflicts < best) {
          best = conflicts
          improved = true
        } else {
          ;[result[first], result[second]] = [result[second], result[first]]
        }
      }
    }
  }
  return result
}
