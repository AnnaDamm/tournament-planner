import type { MatchReport, SelfReportState, TournamentSnapshot } from '../types'
import { applyTransition } from './applyTransition'
import { reduceReport } from './machine'
import { buildMachineContext } from './machineContext'

/** Whether the report can still run out of time; the state machine decides whether it has. */
const isAwaitingAnswer = ({ state, locked, overdueNotifiedAt }: MatchReport) => {
  if (locked || overdueNotifiedAt) {
    return false
  }
  return state === 'reported' || state === 'corrected'
}

/**
 * The section with every report marked whose answer is overdue at `at`. It only depends on the
 * stored timestamps, so it gives the same answer after a reload, a sleep or in another tab. The
 * same object when nothing became overdue.
 */
export const markOverdueReports = (
  snapshot: TournamentSnapshot,
  at: string,
): SelfReportState | undefined => {
  const section = snapshot.selfReport
  if (!section || snapshot.reportOverdueMinutes === undefined) {
    return section
  }
  const waiting = Object.entries(section.reports).filter(([, report]) => isAwaitingAnswer(report))
  return waiting.reduce((current, [matchId, report]) => {
    const context = buildMachineContext(snapshot, matchId)
    const transition = reduceReport(report, { type: 'overdueCheck', at }, context)
    return applyTransition(current, matchId, transition)
  }, section)
}
