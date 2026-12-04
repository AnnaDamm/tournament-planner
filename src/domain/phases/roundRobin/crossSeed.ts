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

const swap = (seeds: Seeded[], first: number, second: number) => {
  ;[seeds[first], seeds[second]] = [seeds[second], seeds[first]]
}

/** Swaps the seed at `first` with later seeds of its tier as long as that lowers the conflicts. */
const swapWhileImproving = (seeds: Seeded[], first: number, startConflicts: number) => {
  let best = startConflicts
  for (let second = first + 1; second < seeds.length; second += 1) {
    if (seeds[first].tier !== seeds[second].tier) {
      continue
    }
    swap(seeds, first, second)
    const conflicts = countConflicts(seeds)
    if (conflicts < best) {
      best = conflicts
    } else {
      swap(seeds, first, second)
    }
  }
  return best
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
      const next = swapWhileImproving(result, first, best)
      improved = improved || next < best
      best = next
    }
  }
  return result
}
