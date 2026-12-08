import type { MatchReport, TournamentSnapshot } from '../../domain/types'
import { t, type MessageKey } from '../../i18n'

/** What the organiser sees of a match at a glance. */
export type ReportStatus = 'none' | 'reported' | 'corrected' | 'agreed' | 'conflict' | 'locked'

export const reportStatusKeys: Record<ReportStatus, MessageKey> = {
  none: 'reportStatusNone',
  reported: 'reportStatusReported',
  corrected: 'reportStatusCorrected',
  agreed: 'reportStatusAgreed',
  conflict: 'reportStatusConflict',
  locked: 'reportStatusLocked',
}

export const getReportStatus = (report: MatchReport | undefined): ReportStatus => {
  switch (report?.state) {
    case 'reported':
    case 'corrected':
    case 'conflict':
      return report.state
    case 'confirmed':
    case 'accepted':
      return 'agreed'
    default:
      // Nothing from players counts here (none, only a lock, or closed by the organiser).
      return report?.locked ? 'locked' : 'none'
  }
}

/** The status in words, naming a lock that the status alone does not say. */
export const describeReportStatus = (report: MatchReport | undefined) => {
  const status = getReportStatus(report)
  // The short button label of a match without reports does not describe a status.
  const textKey = status === 'none' ? 'reportStatusNoneLong' : reportStatusKeys[status]
  const text = t(textKey)
  if (!report?.locked || status === 'locked') {
    return text
  }
  return `${text}, ${t('reportStatusAlsoLocked')}`
}

/**
 * Whether the organiser gets the report button of a match: while players can report here (which
 * needs the local network server), and afterwards wherever there is something to look up.
 */
export const hasReportAccess = (
  snapshot: TournamentSnapshot,
  matchId: string,
  hasServer: boolean,
) => {
  if (hasServer && snapshot.selfReportingEnabled) {
    return true
  }
  const section = snapshot.selfReport
  if (!section) {
    return false
  }
  return Boolean(section.reports[matchId]) || section.log.some((entry) => entry.matchId === matchId)
}
