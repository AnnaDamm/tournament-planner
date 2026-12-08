import type { SelfReportState } from '../types'
import { capLog } from './limits'
import type { Transition } from './machineTypes'

/**
 * The section with the report and the log entries of a transition. Everything unchanged stays the
 * same object, which undo relies on (see merge.ts).
 */
export const applyTransition = (
  selfReport: SelfReportState,
  matchId: string,
  { report, effects }: Transition,
): SelfReportState => {
  const entries = effects.flatMap((effect) => (effect.type === 'log' ? [effect.entry] : []))
  const isSameReport = selfReport.reports[matchId] === report
  if (isSameReport && entries.length === 0) {
    return selfReport
  }
  const { [matchId]: _previous, ...others } = selfReport.reports
  const reports = report ? { ...others, [matchId]: report } : others
  return {
    ...selfReport,
    reports: isSameReport ? selfReport.reports : reports,
    log: entries.length > 0 ? capLog([...selfReport.log, ...entries]) : selfReport.log,
  }
}
