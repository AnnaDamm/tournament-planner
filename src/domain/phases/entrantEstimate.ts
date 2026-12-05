import type { Phase } from '../types'
import { parseRoundRobinConfig } from './roundRobin/config'

/**
 * How many participants a phase has or will have: the frozen entrants once started, otherwise an
 * estimate from its entry rule (for example the top N of the phase before).
 */
export const estimateEntrantCount = (
  phases: Phase[],
  index: number,
  activePlayerCount: number,
): number => {
  const phase = phases[index]
  if (!phase) {
    return activePlayerCount
  }
  if (phase.entrants) {
    return phase.entrants.length
  }
  const previousCount = index > 0 ? estimateEntrantCount(phases, index - 1, activePlayerCount) : 0
  const { entry } = phase
  if (index === 0 || entry.kind === 'all') {
    return activePlayerCount
  }
  if (entry.kind === 'topN') {
    return Math.min(previousCount, Math.max(2, entry.count))
  }
  const groupCount = parseRoundRobinConfig(phases[index - 1].config)?.groupCount ?? 1
  const perGroup = Math.max(1, entry.count) * groupCount + (entry.bestRemaining ?? 0)
  return Math.min(previousCount, perGroup)
}
