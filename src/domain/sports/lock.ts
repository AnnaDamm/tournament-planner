import { getPhaseMode } from '../phases/registry'
import { canDeleteRound } from '../phases/roundDeletion'
import { regeneratesFirstPhase } from '../phases/firstPhaseSeeding'
import type { TournamentSnapshot } from '../types'

type LockSnapshot = Pick<
  TournamentSnapshot,
  'phases' | 'players' | 'rounds' | 'scoring' | 'tieBreakers' | 'ratingDirection'
>

/**
 * Whether the sport and the scoring rules can still change:
 * - unlocked: no round exists, or the generated bracket or groups can be rebuilt (no result,
 *   nothing started), so their formats follow the new sport;
 * - deletable: only planned rounds without results exist (Swiss); delete them to unlock;
 * - fixed: rounds exist that cannot be removed (results, started or generated rounds).
 */
export type SportLock = 'unlocked' | 'deletable' | 'fixed'

const areAllRoundsDeletable = (snapshot: LockSnapshot) =>
  snapshot.rounds.every((round) => {
    const phase = snapshot.phases.find((item) => item.id === round.phaseId)
    const mode = phase && getPhaseMode(phase.mode)
    return mode ? canDeleteRound(round, mode.capabilities) : false
  })

export const getSportLock = (snapshot: LockSnapshot): SportLock => {
  if (snapshot.rounds.length === 0 || regeneratesFirstPhase(snapshot)) {
    return 'unlocked'
  }
  return areAllRoundsDeletable(snapshot) ? 'deletable' : 'fixed'
}
