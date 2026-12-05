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

const shuffledCopy = <T>(items: T[]) => {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

/**
 * Pairs a group (even size) with as few rematches as possible, preferring none.
 *
 * Depth-first branch and bound: opponents without a rematch are tried first, so a rematch-free
 * pairing is returned as soon as one is found (same behaviour as an exhaustive search). The search
 * visits at most `nodeBudget` nodes; if it runs out, the pairing with the fewest rematches found
 * so far is used. The first descent always completes a pairing, so there is always one.
 */
export const pairGroup = (
  group: string[],
  rounds: Round[],
  nodeBudget: number = PAIR_GROUP_NODE_BUDGET,
): Pair[] => {
  const played = collectPlayedPairs(rounds)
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
    const candidates = [...shuffledCopy(fresh), ...shuffledCopy(repeated)]
    for (const second of candidates) {
      const isRematch = played.has(pairKey(first, second))
      const next = others.filter((id) => id !== second)
      current.push([first, second])
      search(next, current, rematches + (isRematch ? 1 : 0))
      current.pop()
      if (bestRematches === 0 || visitedNodes > nodeBudget) {
        return
      }
    }
  }

  search(shuffledCopy(group), [], 0)
  return bestPairs
}
