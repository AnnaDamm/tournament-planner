import type { PhaseTransition } from '../types'
import { rankParticipants } from '../ranking/rank'
import { avoidSameGroupPairings } from './roundRobin/crossSeed'
import type { TransitionResolver } from './types'

const notWithdrawn: TransitionResolver = (prev, placements) =>
  placements
    .map((placement) => placement.participantId)
    .filter((id) => !prev.entrants.find((player) => player.id === id)?.withdrawn)

/**
 * The best N of every group, cross-seeded: all group winners come first (A1, B1, ...), then all
 * runners-up (A2, B2, ...). The order is the seeding of the next phase, so a bracket pairs A1 with
 * the last group's runner-up; members of one group are kept apart in the first bracket round by
 * swapping within a rank tier.
 *
 * "Best remaining" adds participants from the next places (all third-placed first, then the
 * fourth-placed ...). Within a place the groups are compared fairly by values per match played
 * (table points, game difference, point difference), because groups can differ in size.
 */
export const topNPerGroup: TransitionResolver = (prev, placements, transition) => {
  if (transition.kind !== 'topNPerGroup') {
    return []
  }
  const withdrawn = new Set(prev.entrants.filter((player) => player.withdrawn).map((p) => p.id))
  const groups = [...new Set(placements.map((placement) => placement.group ?? ''))].sort()
  const byGroup = groups.map((group) =>
    placements
      .filter(
        (placement) => (placement.group ?? '') === group && !withdrawn.has(placement.participantId),
      )
      .sort((first, second) => first.place - second.place)
      .map((placement) => ({ id: placement.participantId, group })),
  )
  const count = Math.max(1, transition.count)
  const qualified = Array.from({ length: count }, (_, rank) =>
    byGroup.flatMap((members) => (members[rank] ? [{ ...members[rank], tier: rank }] : [])),
  ).flat()
  const ordered = avoidSameGroupPairings(qualified).map((seed) => seed.id)
  const extra = transition.bestRemaining ?? 0
  if (extra <= 0) {
    return ordered
  }
  const stats = new Map(
    rankParticipants(prev.entrants, prev.rounds, prev.ctx).map((p) => [p.id, p]),
  )
  const perMatch = (id: string) => {
    const row = stats.get(id)
    const played = row ? row.wins + row.draws + row.losses : 0
    if (!row || played === 0) {
      return [0, 0, 0]
    }
    return [
      row.matchPoints / played,
      (row.setsWon - row.setsLost) / played,
      (row.scored - row.conceded) / played,
    ]
  }
  const remaining: string[] = []
  for (let rank = count; remaining.length < extra; rank += 1) {
    const tier = byGroup.flatMap((members) => (members[rank] ? [members[rank].id] : []))
    if (tier.length === 0) {
      break
    }
    tier.sort((first, second) => {
      const [a, b] = [perMatch(first), perMatch(second)]
      const index = a.findIndex((value, position) => value !== b[position])
      return index === -1 ? 0 : b[index] - a[index]
    })
    remaining.push(...tier)
  }
  return [...ordered, ...remaining.slice(0, extra)]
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
