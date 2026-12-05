import type { Round } from '../../tournamentTypes'

/**
 * The scheduled start that will still start round 1 automatically, or null when there is
 * none (not set, not a valid date, or a round was already started).
 */
export const getPendingAutoStart = (scheduledStart: string, rounds: Round[]) => {
  if (!scheduledStart || Number.isNaN(new Date(scheduledStart).getTime())) {
    return null
  }
  const hasStartedRound = rounds.some((round) => round.startedAt)
  return hasStartedRound ? null : scheduledStart
}
