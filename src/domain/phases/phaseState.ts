import type { Phase, Round, TournamentSnapshot } from '../types'
import { expectDefined } from '../expectDefined'
import { hasEnteredScore } from '../scoring/games'
import { getPhaseCapabilities, getPhaseMode } from './registry'
import { createPhaseEvaluationContext, getPhaseEntrants } from './scope'
import { transitionResolvers } from './transitions'
import type { PhaseContext, PhaseMode, RoundPlan, RoundRest } from './types'

type PhaseSnapshot = Pick<
  TournamentSnapshot,
  'phases' | 'players' | 'rounds' | 'scoring' | 'tieBreakers' | 'ratingDirection'
> &
  Partial<Pick<TournamentSnapshot, 'participantType' | 'teams'>>

export const getPhase = (snapshot: Pick<TournamentSnapshot, 'phases'>, id: string) =>
  snapshot.phases.find((phase) => phase.id === id)

export const getPhaseRounds = (snapshot: Pick<TournamentSnapshot, 'rounds'>, phaseId: string) =>
  snapshot.rounds.filter((round) => round.phaseId === phaseId)

/** The last phase that has rounds or was started; the first phase otherwise. */
export const getActivePhase = (snapshot: PhaseSnapshot): Phase =>
  [...snapshot.phases]
    .reverse()
    .find(
      (phase) => phase.startedAt || snapshot.rounds.some((round) => round.phaseId === phase.id),
    ) ?? snapshot.phases[0]

export const buildPhaseContext = (
  snapshot: PhaseSnapshot,
  phaseId: string,
): PhaseContext<unknown> | null => {
  const phaseIndex = snapshot.phases.findIndex((phase) => phase.id === phaseId)
  const phase = snapshot.phases[phaseIndex]
  const mode = phase && getPhaseMode(phase.mode)
  if (!phase || !mode) {
    return null
  }
  const entrants = getPhaseEntrants(snapshot, phaseId)
  return {
    phase: { ...phase, config: mode.parseConfig(phase.config) ?? mode.defaultConfig() },
    phaseIndex,
    entrants,
    rounds: getPhaseRounds(snapshot, phaseId),
    ctx: createPhaseEvaluationContext(snapshot, phaseId),
    ...(snapshot.participantType === 'teams' && snapshot.teams ? { teams: snapshot.teams } : {}),
  }
}

/** The round with a new plan applied (a replan also clears people who sat out before). */
export const applyRoundPlan = (round: Round, plan: RoundPlan): Round => {
  const { rest: _previousRest, ...base } = round
  return {
    ...base,
    bye: plan.bye,
    matches: plan.matches,
    standings: plan.standings,
    ...(plan.rest ? { rest: plan.rest } : {}),
  }
}

export const getPhaseModeFor = (phase: Phase): PhaseMode<unknown> | undefined =>
  getPhaseMode(phase.mode)

export const isPhaseComplete = (snapshot: PhaseSnapshot, phaseId: string) => {
  const p = buildPhaseContext(snapshot, phaseId)
  return Boolean(p && getPhaseMode(p.phase.mode)?.isComplete(p))
}

/** Lets every phase fill in dependent matches (elimination advancement); a no-op for Swiss. */
export const applyPhaseResolution = <T extends PhaseSnapshot>(snapshot: T): T => {
  let rounds = snapshot.rounds
  snapshot.phases.forEach((phase) => {
    const mode = getPhaseMode(phase.mode)
    if (!mode?.resolveRounds) {
      return
    }
    const p = buildPhaseContext({ ...snapshot, rounds }, phase.id)
    if (!p) {
      return
    }
    const resolved = mode.resolveRounds(p)
    const byNumber = new Map(resolved.map((round) => [round.number, round]))
    rounds = rounds.map((round) => byNumber.get(round.number) ?? round)
  })
  return rounds === snapshot.rounds ? snapshot : { ...snapshot, rounds }
}

/** The matches whose scores conflict with the resolution of their phase. */
export const getResolutionConflicts = (snapshot: PhaseSnapshot): Set<string> =>
  new Set(
    snapshot.phases.flatMap((phase) => {
      const mode = getPhaseMode(phase.mode)
      if (!mode?.getResolveConflicts) {
        return []
      }
      const p = buildPhaseContext(snapshot, phase.id)
      return p ? mode.getResolveConflicts(p) : []
    }),
  )

/** The resting participants per round number of the modes that rest people without a bye. */
export const getRestsByRound = (phases: Phase[], snapshot: PhaseSnapshot) => {
  const result = new Map<number, RoundRest[]>()
  phases.forEach((phase) => {
    const mode = getPhaseMode(phase.mode)
    if (!mode?.getRoundRests) {
      return
    }
    const p = buildPhaseContext(snapshot, phase.id)
    if (!p) {
      return
    }
    for (const round of p.rounds) {
      result.set(round.number, mode.getRoundRests(p, round))
    }
  })
  return result
}

/** The context of a phase that is known to be part of the snapshot. */
const requirePhaseContext = (snapshot: PhaseSnapshot, phaseId: string) =>
  expectDefined(buildPhaseContext(snapshot, phaseId), `the context of phase ${phaseId}`)

/** The phase after the active one when it can be started now: the active phase is complete. */
const getNextPhaseToStart = (snapshot: PhaseSnapshot) => {
  const active = getActivePhase(snapshot)
  const next = snapshot.phases[snapshot.phases.findIndex((phase) => phase.id === active.id) + 1]
  if (!next || next.startedAt || !isPhaseComplete(snapshot, active.id)) {
    return undefined
  }
  const resolver = transitionResolvers[next.entry.kind]
  const mode = getPhaseMode(next.mode)
  return resolver && mode ? { active, next, resolver, mode } : undefined
}

/** False when the active phase has planned all its rounds (no "Create round" button then). */
export const canCreateRound = (snapshot: PhaseSnapshot): boolean => {
  const active = getActivePhase(snapshot)
  const p = buildPhaseContext(snapshot, active.id)
  const mode = getPhaseMode(active.mode)
  if (!p || !mode) {
    return false
  }
  return mode.canCreateRound?.(p) ?? true
}

/** The phase that "Start next phase" would start now, if any. */
export const getStartablePhase = (snapshot: PhaseSnapshot): Phase | undefined =>
  getNextPhaseToStart(snapshot)?.next

/** Starts the phase after the active one when the active one is complete. */
export const startNextPhase = <T extends PhaseSnapshot>(snapshot: T): T => {
  const target = getNextPhaseToStart(snapshot)
  if (!target) {
    return snapshot
  }
  const { active, next, resolver, mode } = target
  // Advancing ends the active phase: its last bye counts for the transition.
  const prevBase = requirePhaseContext(snapshot, active.id)
  const prev = { ...prevBase, ctx: createPhaseEvaluationContext(snapshot, active.id, true) }
  const entrants = resolver(
    prev,
    expectDefined(getPhaseMode(active.mode), 'the mode of the active phase').getPlacements(prev),
    next.entry,
  )
  const phases = snapshot.phases.map((phase) =>
    phase.id === next.id ? { ...phase, entrants, startedAt: new Date().toISOString() } : phase,
  )
  const started = { ...snapshot, phases }
  const firstRoundNumber = Math.max(0, ...snapshot.rounds.map((round) => round.number)) + 1
  const created = mode.initPhase(requirePhaseContext(started, next.id), firstRoundNumber)
  return applyPhaseResolution({ ...started, rounds: [...snapshot.rounds, ...created] })
}

/**
 * Creates the rounds of the first phase for modes that plan everything up front (brackets).
 * Returns the snapshot unchanged when the tournament has rounds already or the mode plans
 * its rounds one by one (Swiss).
 */
export const startFirstPhase = <T extends PhaseSnapshot>(snapshot: T): T => {
  const first = snapshot.phases[0]
  const mode = first && getPhaseMode(first.mode)
  if (!first || !mode || mode.capabilities.manualRounds || snapshot.rounds.length > 0) {
    return snapshot
  }
  const created = mode.initPhase(requirePhaseContext(snapshot, first.id), 1)
  return created.length === 0 ? snapshot : applyPhaseResolution({ ...snapshot, rounds: created })
}

const findRound = (snapshot: PhaseSnapshot, number: number) =>
  snapshot.rounds.find((round) => round.number === number)

const replaceRound = (rounds: Round[], replacement: Round) =>
  rounds.map((round) => (round.number === replacement.number ? replacement : round))

/** Plans a round again (reroll) unless scores were entered; returns the full round list. */
export const rerollRoundInSnapshot = (snapshot: PhaseSnapshot, number: number): Round[] => {
  const round = findRound(snapshot, number)
  const p = round && buildPhaseContext(snapshot, round.phaseId)
  const mode = p && getPhaseMode(p.phase.mode)
  if (!round || !p || !mode?.capabilities.reroll) {
    return snapshot.rounds
  }
  if (round.matches.some(hasEnteredScore)) {
    return snapshot.rounds
  }
  const plan = mode.planRound(p, round, { preferredBye: round.bye ?? undefined })
  return replaceRound(snapshot.rounds, applyRoundPlan(round, plan))
}

export const rerollByeInSnapshot = (snapshot: PhaseSnapshot, number: number): Round[] => {
  const round = findRound(snapshot, number)
  const p = round && buildPhaseContext(snapshot, round.phaseId)
  const mode = p && getPhaseMode(p.phase.mode)
  if (!round || !p || !mode?.rerollBye || !getPhaseCapabilities(p.phase)?.rerollBye) {
    return snapshot.rounds
  }
  return replaceRound(snapshot.rounds, mode.rerollBye(p, round))
}

export const fillUnknownInSnapshot = (snapshot: PhaseSnapshot, number: number): Round[] => {
  const round = findRound(snapshot, number)
  const p = round && buildPhaseContext(snapshot, round.phaseId)
  const mode = p && getPhaseMode(p.phase.mode)
  if (!round || !p || !mode?.fillUnknown || !mode.capabilities.fillUnknown) {
    return snapshot.rounds
  }
  return replaceRound(snapshot.rounds, mode.fillUnknown(p, round))
}
