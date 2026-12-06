import type { Participant, Round, TournamentSnapshot } from '../types'
import { canDeleteParticipant } from '../participants'
import { hasEnteredScore } from '../scoring/games'
import { applyPhaseResolution, buildPhaseContext } from './phaseState'
import { getPhaseMode } from './registry'

type SeedingSnapshot = Pick<
  TournamentSnapshot,
  'phases' | 'players' | 'rounds' | 'scoring' | 'tieBreakers' | 'ratingDirection'
> &
  Partial<Pick<TournamentSnapshot, 'participantType' | 'teams'>>

const hasEnteredResult = (rounds: Round[]) =>
  rounds.some((round) => round.matches.some(hasEnteredScore))

/** The first phase when its mode plans every round up front (bracket, groups); Swiss plans per round. */
const getUpFrontFirstPhase = (snapshot: SeedingSnapshot) => {
  const first = snapshot.phases[0]
  const mode = first && getPhaseMode(first.mode)
  return first && mode && !mode.capabilities.manualRounds ? { first, mode } : undefined
}

/**
 * Whether the seeding of the first phase can still change. Never after a result was entered. A
 * generated bracket or group structure is also fixed once a round started or a later phase exists.
 */
export const canChangeFirstPhaseSeeding = (snapshot: SeedingSnapshot): boolean => {
  if (hasEnteredResult(snapshot.rounds)) {
    return false
  }
  const upFront = getUpFrontFirstPhase(snapshot)
  if (!upFront) {
    return true
  }
  return !snapshot.rounds.some((round) => round.startedAt || round.phaseId !== upFront.first.id)
}

/** New participants only join a phase that plans up front while its structure can still change. */
export const canAddParticipants = (snapshot: SeedingSnapshot): boolean => {
  if (!getUpFrontFirstPhase(snapshot)) {
    return true
  }
  // Teams of a "draw once" tournament are drawn when the bracket is built; a team added later has no members.
  const isDrawnOnce = snapshot.participantType === 'teams' && snapshot.teams?.mode === 'drawOnce'
  if (isDrawnOnce && snapshot.rounds.length > 0) {
    return false
  }
  return canChangeFirstPhaseSeeding(snapshot)
}

/** Whether a participant change must rebuild the generated bracket or groups of the first phase. */
export const regeneratesFirstPhase = (snapshot: SeedingSnapshot): boolean =>
  Boolean(getUpFrontFirstPhase(snapshot)) &&
  snapshot.rounds.length > 0 &&
  canChangeFirstPhaseSeeding(snapshot)

/**
 * Whether a participant can be deleted: while the first phase can still be rebuilt they leave the
 * bracket; afterwards only participants no round refers to.
 */
export const canDeleteParticipantNow = (snapshot: SeedingSnapshot, id: string): boolean =>
  regeneratesFirstPhase(snapshot) || canDeleteParticipant(snapshot.rounds, id)

/** Whether the first phase draws its seeds at random, so a manual order has no effect on them. */
export const hasRandomSeeding = (snapshot: SeedingSnapshot): boolean => {
  const upFront = getUpFrontFirstPhase(snapshot)
  if (!upFront) {
    return false
  }
  const config = upFront.mode.parseConfig(upFront.first.config) as { seeding?: string } | null
  return config?.seeding === 'random'
}

/** The rounds of the first phase built again from the current participants (no result exists). */
export const regenerateFirstPhaseRounds = (snapshot: SeedingSnapshot): Round[] => {
  const upFront = getUpFrontFirstPhase(snapshot)
  if (!upFront || !regeneratesFirstPhase(snapshot)) {
    return snapshot.rounds
  }
  const withoutRounds = { ...snapshot, rounds: [] }
  const context = buildPhaseContext(withoutRounds, upFront.first.id)
  if (!context) {
    return snapshot.rounds
  }
  const created = upFront.mode.initPhase(context, 1)
  return applyPhaseResolution({ ...withoutRounds, rounds: created }).rounds
}

/** The participants with a change applied, and the rounds that follow from it. */
export const withParticipantChange = (
  snapshot: SeedingSnapshot,
  players: Participant[],
): { players: Participant[]; rounds: Round[] } => ({
  players,
  rounds: regenerateFirstPhaseRounds({ ...snapshot, players }),
})
