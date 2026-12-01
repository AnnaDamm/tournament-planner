import type { PhaseTransition } from '../types'
import { rankParticipants } from '../ranking/rank'
import type { TransitionResolver } from './types'

const notWithdrawn: TransitionResolver = (prev, placements) =>
  placements
    .map((placement) => placement.participantId)
    .filter((id) => !prev.entrants.find((player) => player.id === id)?.withdrawn)

/**
 * The best N of every group, cross-seeded: all group winners come first (A1, B1, ...), then all
 * runners-up (A2, B2, ...). The order is the seeding of the next phase, so a bracket pairs A1 with
 * the last group's runner-up. "Best remaining" adds the best of the others by their results.
 */
export const topNPerGroup: TransitionResolver = (prev, placements, transition) => {
  if (transition.kind !== 'topNPerGroup') return []
  const withdrawn = new Set(prev.entrants.filter((player) => player.withdrawn).map((p) => p.id))
  const groups = [...new Set(placements.map((placement) => placement.group ?? ''))].sort()
  const byGroup = groups.map((group) =>
    placements
      .filter(
        (placement) => (placement.group ?? '') === group && !withdrawn.has(placement.participantId),
      )
      .sort((first, second) => first.place - second.place)
      .map((placement) => placement.participantId),
  )
  const count = Math.max(1, transition.count)
  const qualified = Array.from({ length: count }, (_, rank) =>
    byGroup.flatMap((ids) => (ids[rank] ? [ids[rank]] : [])),
  ).flat()
  const extra = transition.bestRemaining ?? 0
  if (extra <= 0) return qualified
  const taken = new Set(qualified)
  const remaining = rankParticipants(prev.entrants, prev.rounds, prev.ctx)
    .map((player) => player.id)
    .filter((id) => !taken.has(id) && !withdrawn.has(id))
  return [...qualified, ...remaining.slice(0, extra)]
}

// Append-only: one entry per transition kind.
export const transitionResolvers: Partial<Record<PhaseTransition['kind'], TransitionResolver>> = {
  all: notWithdrawn,
  topNPerGroup,
  topN: (prev, placements, transition) =>
    notWithdrawn(prev, placements, transition).slice(
      0,
      // Never fewer than two entrants (when that many are available): a phase with a single
      // entrant could only play a bye and never complete. The parser and the editor clamp too,
      // but a resolver must not trust the stored count (hand-edited or older data).
      transition.kind === 'topN' ? Math.max(2, transition.count) : undefined,
    ),
}
