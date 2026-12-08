import { describe, expect, it } from 'vitest'
import type { MatchReport, ReportAction, ReportLogEntry, SelfReportState } from '../types'
import { emptySelfReport } from './merge'
import { getOrganiserNotices, MAX_NEWS } from './organiserNotices'

const at = (minute: number) => `2026-01-01T10:${String(minute).padStart(2, '0')}:00.000Z`

const entry = (action: ReportAction, matchId: string, minute: number): ReportLogEntry => ({
  action,
  matchId,
  at: at(minute),
  actor: { kind: 'player', id: 'p1' },
})

const section = (
  reports: Record<string, MatchReport>,
  log: ReportLogEntry[] = [],
): SelfReportState => ({ ...emptySelfReport(), reports, log })

describe('open notices', () => {
  it('keeps exactly the conflicts, whatever else happens', () => {
    const { open } = getOrganiserNotices(
      section(
        {
          m1: { state: 'conflict', locked: true },
          m2: { state: 'reported' },
          m3: { state: 'open', locked: true, lockedByOrganiser: true },
          m4: { state: 'closed', closedAt: at(3) },
        },
        [entry('reject', 'm1', 1), entry('lock', 'm1', 2), entry('reject', 'm4', 1)],
      ),
    )

    expect(open.map(({ kind, matchId }) => [kind, matchId])).toEqual([['conflict', 'm1']])
  })

  it('stays the same conflict when the capped log has dropped its entries', () => {
    const submission = (side: 'a' | 'b', minute: number) => ({
      side,
      by: `p-${side}`,
      entry: {},
      at: at(minute),
      submissionId: `s-${side}`,
    })
    const reports: Record<string, MatchReport> = {
      m1: { state: 'conflict', first: submission('a', 1), correction: submission('b', 2) },
    }

    const withLog = getOrganiserNotices(section(reports, [entry('reject', 'm1', 3)]))
    const withoutLog = getOrganiserNotices(section(reports))

    expect(withoutLog.open).toEqual(withLog.open)
    expect(withLog.open[0]?.id).toBe('conflict:m1:s-a:s-b')
  })

  it('names a result that could not be entered, and does not call it good news', () => {
    const notices = getOrganiserNotices(
      section({ m1: { state: 'conflict', locked: true } }, [
        entry('confirm', 'm1', 5),
        entry('blocked', 'm1', 5),
      ]),
    )

    expect(notices.open.map((notice) => notice.kind)).toEqual(['blocked'])
    expect(notices.news).toEqual([])
  })
})

describe('news', () => {
  it('lists confirmations, accepted corrections and overdue reports, newest first', () => {
    const log = [
      entry('report', 'm1', 1),
      entry('confirm', 'm1', 2),
      entry('accept', 'm2', 3),
      entry('overdue', 'm3', 4),
      entry('organiserResult', 'm3', 5),
    ]

    const { news } = getOrganiserNotices(section({}, log))

    expect(news.map((notice) => notice.kind)).toEqual(['overdue', 'accepted', 'confirmed'])
  })

  it('is limited to the latest ones', () => {
    const log = Array.from({ length: MAX_NEWS + 5 }, (_, index) =>
      entry('confirm', `m${index}`, index),
    )

    const { news } = getOrganiserNotices(section({}, log))

    expect(news).toHaveLength(MAX_NEWS)
    expect(news[0]?.matchId).toBe(`m${MAX_NEWS + 4}`)
  })

  it('is empty without self-reporting', () => {
    expect(getOrganiserNotices(undefined)).toEqual({ open: [], news: [] })
  })
})
