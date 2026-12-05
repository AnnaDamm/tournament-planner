import { isUnknownParticipantId } from '../../ids'
import type { Participant, ParticipantId, Round } from '../../types'
import type { PhaseContext, PhaseMode, Placement } from '../types'
import { getDecision } from './advance'
import { getBracketFormatFor, getBracketSeededIds } from './shared'
import { parseEliminationConfig, type EliminationConfig } from './config'
import { buildDoubleEliminationRounds } from './doubleBuild'
import { findMatch, isGrandFinalResetNeeded, resolveDouble } from './doubleReset'
import { seedEntrants } from './seeding'

export { buildDoubleEliminationRounds, type DoubleBracketOptions } from './doubleBuild'
export { isGrandFinalResetNeeded }

export type DoubleEliminationConfig = Omit<EliminationConfig, 'thirdPlaceMatch'> & {
  /** Play a second grand final when the winner of the losers bracket wins the first one. */
  grandFinalReset: boolean
}

/**
 * Format overrides counted from the end: index 0 = grand final (and its reset), index 1 = the
 * finals of the winners and of the losers bracket.
 */
export const defaultDoubleEliminationConfig = (): DoubleEliminationConfig => ({
  seeding: 'standard',
  grandFinalReset: true,
  formatByRoundFromEnd: [],
})

export const parseDoubleEliminationConfig = (raw: unknown): DoubleEliminationConfig | null => {
  const base = parseEliminationConfig(raw)
  if (!base) {
    return null
  }
  const value = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  return {
    seeding: base.seeding,
    formatByRoundFromEnd: base.formatByRoundFromEnd,
    grandFinalReset: value.grandFinalReset !== false,
  }
}

type DoubleElimination = PhaseContext<DoubleEliminationConfig>

/** The participants that skip the first winners round (they enter in the second one). */
export const getDoubleByeParticipantIds = (rounds: Round[]): ParticipantId[] =>
  rounds
    .filter((round) => round.matches.some((match) => match.bracket === 'winners'))
    .slice(1, 2)
    .flatMap((round) =>
      round.matches.flatMap((match) => [
        ...(match.sourceA?.kind === 'seed' && !isUnknownParticipantId(match.a) ? [match.a] : []),
        ...(match.sourceB?.kind === 'seed' && !isUnknownParticipantId(match.b) ? [match.b] : []),
      ]),
    )

const getPlacements = (p: DoubleElimination): Placement[] => {
  const seeded = getBracketSeededIds(p.rounds)
  const places = new Map<ParticipantId, { place: number; placeTo?: number }>()
  // Who loses in the losers bracket is out: the later the round, the better the place.
  const losersRounds = p.rounds.filter((round) =>
    round.matches.some((match) => match.bracket === 'losers'),
  )
  let first = 3
  ;[...losersRounds].reverse().forEach((round) => {
    const last = first + round.matches.length - 1
    round.matches.forEach((match) => {
      const decision = getDecision(p.ctx.rules, round, match)
      if (decision) {
        places.set(decision.loser, { place: first, ...(last > first ? { placeTo: last } : {}) })
      }
    })
    first = last + 1
  })
  const reset = findMatch(p.rounds, 'grandFinalReset')
  const deciding =
    reset && isGrandFinalResetNeeded(p.ctx.rules, p.rounds) ? reset : findMatch(p.rounds, 'final')
  const decision = deciding && getDecision(p.ctx.rules, deciding.round, deciding.match)
  if (decision) {
    places.set(decision.winner, { place: 1 })
    places.set(decision.loser, { place: 2 })
  }
  const alive = seeded.filter((id) => !places.has(id))
  const waiting = alive.map((participantId) => ({
    participantId,
    place: 1,
    ...(alive.length > 1 ? { placeTo: alive.length } : {}),
  }))
  const decided = [...places.entries()].map(([participantId, place]) => ({
    participantId,
    ...place,
  }))
  return [...waiting, ...decided].sort(
    (a, b) =>
      a.place - b.place || seeded.indexOf(a.participantId) - seeded.indexOf(b.participantId),
  )
}

export const doubleEliminationMode: PhaseMode<DoubleEliminationConfig> = {
  id: 'doubleElimination',
  labelKey: 'doubleEliminationMode',
  capabilities: {
    manualRounds: false,
    reroll: false,
    rerollBye: false,
    swapParticipants: false,
    fillUnknown: false,
    resolvesRounds: true,
  },
  defaultConfig: defaultDoubleEliminationConfig,
  parseConfig: parseDoubleEliminationConfig,
  initPhase: (p, firstRoundNumber) =>
    buildDoubleEliminationRounds({
      ids: seedEntrants(p.entrants, p.phase.config.seeding).map(
        (participant: Participant) => participant.id,
      ),
      phaseId: p.phase.id,
      firstRoundNumber,
      grandFinalReset: p.phase.config.grandFinalReset,
      formatFor: getBracketFormatFor(p),
    }),
  planRound: (_p, round) => ({ bye: null, matches: round.matches }),
  resolveRounds: (p) => resolveDouble(p.ctx.rules, p.rounds).rounds,
  getResolveConflicts: (p) => resolveDouble(p.ctx.rules, p.rounds).conflicts,
  isComplete: (p) => {
    const skipReset = !isGrandFinalResetNeeded(p.ctx.rules, p.rounds)
    return (
      p.rounds.length > 0 &&
      p.rounds.every((round) =>
        round.matches.every(
          (match) =>
            (skipReset && match.bracket === 'grandFinalReset') ||
            getDecision(p.ctx.rules, round, match) !== null,
        ),
      )
    )
  },
  getPlacements,
}
