import { describe, expect, it } from 'vitest'
import { atMinute, playerEvent, reportSnapshot, run, WIN_A, WIN_B } from '../../test/reportMachine'
import type { MatchReport, TournamentSnapshot } from '../types'
import { emptySelfReport } from './merge'
import { reportsAfterUndo } from './syncReports'

const first = playerEvent('report', 'p1', WIN_A)
const reject = playerEvent('reject', 'p1')
const conflict = run([first, playerEvent('report', 'p2', WIN_B), reject]) as MatchReport
const reported = run([first]) as MatchReport

const withReport = (snapshot: TournamentSnapshot, report: MatchReport) => ({
  ...snapshot,
  selfReport: { ...emptySelfReport(), reports: { m1: report } },
})

const undo = (current: TournamentSnapshot, restored: TournamentSnapshot) =>
  reportsAfterUndo({ current, restored, at: atMinute(30) })?.reports.m1

describe('undoing an organiser edit while a conflict exists', () => {
  it('keeps the conflict when the restored match has no score', () => {
    const current = withReport(reportSnapshot(), conflict)
    expect(undo(current, withReport(reportSnapshot(), reported))).toBe(conflict)
  })

  it('does not put a conflict on a pairing it does not belong to', () => {
    const swappedMatch = reportSnapshot({ match: { b: 'p3' } })
    const otherConflict = run(
      [first, playerEvent('report', 'p3', WIN_B), reject],
      swappedMatch,
    ) as MatchReport
    const swapped = withReport(swappedMatch, otherConflict)
    const restored = withReport(reportSnapshot(), reported)
    expect(undo(swapped, restored)).toEqual(reported)
  })

  it('settles the conflict when the undo brings a score back', () => {
    const current = withReport(reportSnapshot(), conflict)
    const scored = reportSnapshot({ match: { sets: [{ a: '21', b: '3' }] } })
    const result = undo(current, withReport(scored, reported))
    expect(result).toMatchObject({ state: 'closed', locked: true, closedAt: atMinute(30) })
    expect(result).not.toHaveProperty('lockedByOrganiser')
    expect(result?.first).toEqual(conflict.first)
  })
})
