import { getMatchSideIds } from '../../participants'
import type { Round } from '../../types'

/**
 * Maximum number of search nodes the rematch-avoiding search may visit. A rematch-free pairing
 * that exists is normally found after a handful of nodes; the budget only matters when none
 * exists (or it is very hard to find), where an unbounded search would freeze the app.
 */
export const PAIR_GROUP_NODE_BUDGET = 20_000

type Pair = [string, string]

const pairKey = (firstId: string, secondId: string) =>
  firstId < secondId ? `${firstId}|${secondId}` : `${secondId}|${firstId}`

const collectPlayedPairs = (rounds: Round[]) => {
  const played = new Set<string>()
  const matches = rounds.flatMap((round) => round.matches)
  for (const match of matches) {
    for (const idA of getMatchSideIds(match, 'a')) {
      for (const idB of getMatchSideIds(match, 'b')) {
        played.add(pairKey(idA, idB))
      }
    }
  }
  return played
}

export const shuffled = <T>(items: T[]) => {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

/**
 * Phase 1: the original randomised search for a pairing without any rematch. Returns null when
 * none exists or the node budget runs out first.
 */
const findWithoutRematches = (
  group: string[],
  played: Set<string>,
  nodeBudget: number,
): Pair[] | null => {
  let visitedNodes = 0

  const search = (remaining: string[]): Pair[] | null => {
    visitedNodes += 1
    if (visitedNodes > nodeBudget) {
      return null
    }
    if (remaining.length === 0) {
      return []
    }
    const first = remaining[0]
    for (const second of shuffled(remaining.slice(1))) {
      if (played.has(pairKey(first, second))) {
        continue
      }
      const rest = search(remaining.filter((id) => id !== first && id !== second))
      if (rest) {
        return [[first, second], ...rest]
      }
      if (visitedNodes > nodeBudget) {
        return null
      }
    }
    return null
  }

  return search(shuffled(group))
}

/**
 * Phase 2: depth-first branch and bound for the pairing with the fewest rematches. The first
 * descent always completes a pairing, so a result exists even when the budget is tiny.
 */
const findFewestRematches = (group: string[], played: Set<string>, nodeBudget: number): Pair[] => {
  let bestPairs: Pair[] = []
  let bestRematches = Number.POSITIVE_INFINITY
  let visitedNodes = 0

  const search = (remaining: string[], current: Pair[], rematches: number) => {
    visitedNodes += 1
    const exhausted = visitedNodes > nodeBudget && bestRematches < Number.POSITIVE_INFINITY
    if (exhausted || rematches >= bestRematches) {
      return
    }
    if (remaining.length === 0) {
      bestPairs = [...current]
      bestRematches = rematches
      return
    }
    const [first, ...others] = remaining
    const fresh = others.filter((id) => !played.has(pairKey(first, id)))
    const repeated = others.filter((id) => played.has(pairKey(first, id)))
    for (const second of [...shuffled(fresh), ...shuffled(repeated)]) {
      const isRematch = played.has(pairKey(first, second))
      current.push([first, second])
      search(
        others.filter((id) => id !== second),
        current,
        rematches + (isRematch ? 1 : 0),
      )
      current.pop()
      if (bestRematches === 0 || visitedNodes > nodeBudget) {
        return
      }
    }
  }

  search(shuffled(group), [], 0)
  return bestPairs
}

/**
 * Pairs a group (even size) with as few rematches as possible, preferring none.
 *
 * Phase 1 searches for a rematch-free pairing (random order, same as before the budget existed).
 * Only if there is none, or the search exceeds `nodeBudget` nodes, phase 2 minimises the number
 * of rematches, again within the budget. Both phases are bounded, so the app cannot freeze.
 */
export const pairGroup = (
  group: string[],
  rounds: Round[],
  nodeBudget: number = PAIR_GROUP_NODE_BUDGET,
): Pair[] => {
  if (group.length % 2 !== 0) {
    throw new Error('pairGroup needs an even number of participants')
  }
  const played = collectPlayedPairs(rounds)
  return (
    findWithoutRematches(group, played, nodeBudget) ??
    findFewestRematches(group, played, nodeBudget)
  )
}
