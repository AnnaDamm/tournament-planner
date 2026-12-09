import type { MatchReport } from '../types'

/**
 * A conflict is final: the organiser has to check it and enter the result, and nobody can lift
 * the lock or reset the report. Entering the result keeps the lock (the report is closed but still
 * locked, without the organiser's own flag), so that removing the result again brings the
 * conflict back instead of reopening the match for players.
 */
export const hasFinalLock = (report: MatchReport | undefined) => {
  if (!report) {
    return false
  }
  if (report.state === 'conflict') {
    return true
  }
  return report.state === 'closed' && report.locked === true && !report.lockedByOrganiser
}
