import type { Participant, Round, TournamentSnapshot } from '../types'
import { hasEnteredScore } from '../scoring/games'
import { applyPhaseResolution, buildPhaseContext } from './phaseState'
import { getPhaseMode } from './registry'

type SeedingSnapshot = Pick<
  TournamentSnapshot,
  'phases' | 'players' | 'rounds' | 'scoring' | 'tieBreakers'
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
export const canAddParticipants = (snapshot: SeedingSnapshot): boolean =>
  !getUpFrontFirstPhase(snapshot) || canChangeFirstPhaseSeeding(snapshot)

/** Whether a participant change must rebuild the generated bracket or groups of the first phase. */
export const regeneratesFirstPhase = (snapshot: SeedingSnapshot): boolean =>
  Boolean(getUpFrontFirstPhase(snapshot)) &&
  snapshot.rounds.length > 0 &&
  canChangeFirstPhaseSeeding(snapshot)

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
