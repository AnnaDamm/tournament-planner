import { describe, expect, it } from 'vitest'
import { emptySelfReport } from '../../domain/selfReport/merge'
import type { MatchReport, ReportState } from '../../domain/types'
import { reportSnapshot } from '../../test/reportMachine'
import { getReportStatus, hasReportAccess } from './reportStatus'

describe('getReportStatus', () => {
  it.each([
    ['reported', 'reported'],
    ['corrected', 'corrected'],
    ['confirmed', 'agreed'],
    ['accepted', 'agreed'],
    ['conflict', 'conflict'],
    ['closed', 'none'],
  ] as [ReportState, string][])('shows %s as %s', (state, status) => {
    expect(getReportStatus({ state })).toBe(status)
  })

  it('shows a lock where players have nothing to say', () => {
    const locked: MatchReport = { state: 'open', locked: true }
    expect(getReportStatus(locked)).toBe('locked')
    expect(getReportStatus(undefined)).toBe('none')
  })
})

describe('hasReportAccess', () => {
  it('offers every match while players can report', () => {
    expect(hasReportAccess(reportSnapshot(), 'm1', true)).toBe(true)
    expect(hasReportAccess(reportSnapshot(), 'm1', false)).toBe(false)
  })

  it('still offers a match with a history after switching off', () => {
    const entry = {
      at: '2026-01-01T10:00:00.000Z',
      actor: { kind: 'organiser' as const },
      action: 'lock' as const,
      matchId: 'm1',
    }
    const selfReport = { ...emptySelfReport(), log: [entry] }
    const snapshot = reportSnapshot({ snapshot: { selfReportingEnabled: false, selfReport } })

    expect(hasReportAccess(snapshot, 'm1', true)).toBe(true)
    expect(hasReportAccess(snapshot, 'm2', true)).toBe(false)
  })
})
