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

export type AutoStartKind = 'waiting' | 'today' | 'later'

/**
 * A start time that has passed means round 1 only waits for enough participants; a start on
 * another day needs its date in the notice.
 */
export const getAutoStartKind = (scheduledStart: string, now: Date): AutoStartKind => {
  const start = new Date(scheduledStart)
  if (start.getTime() <= now.getTime()) {
    return 'waiting'
  }
  return start.toDateString() === now.toDateString() ? 'today' : 'later'
}
