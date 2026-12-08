import type { MatchReport, ReportAction, ReportLogEntry, SelfReportState } from '../types'

/**
 * What the organiser is told about. A new occasion needs a kind here and a text for it
 * (layout/notices/noticeTexts.ts); the inbox, the popups and the system notifications follow.
 */
export type NoticeKind = 'confirmed' | 'accepted' | 'overdue' | 'conflict' | 'blocked'

export type OrganiserInboxNotice = {
  /** The same for the same occasion, also after a reload and in other tabs. */
  id: string
  kind: NoticeKind
  matchId: string
  at: string
}

export type OrganiserNotices = {
  /** Conflicts, derived from the reports: they stay until the organiser has handled them. */
  open: OrganiserInboxNotice[]
  /** Information from the log, newest first. */
  news: OrganiserInboxNotice[]
}

export const MAX_NEWS = 20

const newsKinds: Partial<Record<ReportAction, NoticeKind>> = {
  confirm: 'confirmed',
  accept: 'accepted',
  overdue: 'overdue',
}

const toNotice = (kind: NoticeKind, matchId: string, at: string): OrganiserInboxNotice => ({
  id: `${kind}:${matchId}:${at}`,
  kind,
  matchId,
  at,
})

const conflictActions: ReportAction[] = ['correct', 'reject', 'blocked']

/**
 * The id and time come from the report alone: the log is capped, and a conflict whose entries are
 * gone must not turn into a new one. The log only chooses the wording.
 */
const toConflictNotice = (
  matchId: string,
  { first, correction }: MatchReport,
  log: ReportLogEntry[],
): OrganiserInboxNotice => {
  const cause = log.findLast(
    (entry) => entry.matchId === matchId && conflictActions.includes(entry.action),
  )
  return {
    id: ['conflict', matchId, first?.submissionId, correction?.submissionId].join(':'),
    kind: cause?.action === 'blocked' ? 'blocked' : 'conflict',
    matchId,
    at: correction?.at ?? first?.at ?? '',
  }
}

const newestFirst = (a: OrganiserInboxNotice, b: OrganiserInboxNotice) => b.at.localeCompare(a.at)

const openNotices = ({ reports, log }: SelfReportState) =>
  Object.entries(reports)
    .filter(([, report]) => report.state === 'conflict')
    .map(([matchId, report]) => toConflictNotice(matchId, report, log))
    .toSorted(newestFirst)

/** An agreement that could not be stored is a conflict, not good news. */
const wasBlocked = (agreement: ReportLogEntry, log: ReportLogEntry[]) =>
  log.some(
    (entry) =>
      entry.action === 'blocked' &&
      entry.matchId === agreement.matchId &&
      entry.at === agreement.at,
  )

const newsNotices = ({ log }: SelfReportState) => {
  const notices = log.flatMap((entry) => {
    const kind = newsKinds[entry.action]
    if (!kind || wasBlocked(entry, log)) {
      return []
    }
    return [toNotice(kind, entry.matchId, entry.at)]
  })
  return notices.toSorted(newestFirst).slice(0, MAX_NEWS)
}

export const getNoticeIds = (section: SelfReportState | undefined) => {
  const { open, news } = getOrganiserNotices(section)
  return [...open, ...news].map((notice) => notice.id)
}

export const getOrganiserNotices = (section: SelfReportState | undefined): OrganiserNotices => {
  if (!section) {
    return { open: [], news: [] }
  }
  return { open: openNotices(section), news: newsNotices(section) }
}
