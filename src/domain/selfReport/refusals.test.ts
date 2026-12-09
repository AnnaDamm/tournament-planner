import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from '../snapshot'
import { atMinute, reportSnapshot, WIN_A } from '../../test/reportMachine'
import type { RefusedSubmission, SelfReportState, TournamentSnapshot } from '../types'
import { processInboxEvent } from './inboxEvents'
import { MAX_REFUSALS, MAX_REFUSALS_PER_PARTICIPANT } from './limits'
import { emptySelfReport, mergeAfterUndo } from './merge'
import { revokeDevicesOfRemovedParticipants } from './devices'
import { mergeRefusals, recordRefusal, refusalsOf, withoutRefusalsOfRemoved } from './refusals'
import { selfReportAfterClear, selfReportAfterImport, withoutDeviceData } from './section'

const now = atMinute(5)

const reportData = (extra: Record<string, unknown> = {}) => ({
  tournamentId: 'ignored',
  participantId: 'p1',
  deviceId: 'd1',
  matchId: 'm1',
  submissionId: 's1',
  action: 'report',
  entry: WIN_A,
  at: now,
  ...extra,
})

const send = (snapshot: TournamentSnapshot, extra: Record<string, unknown> = {}) => {
  const data = reportData({ tournamentId: snapshot.id, ...extra })
  const outcome = processInboxEvent(snapshot, { kind: 'report', data }, now)
  const selfReport = outcome.selfReport ?? snapshot.selfReport
  return { outcome, snapshot: { ...snapshot, selfReport } }
}

const refusal = (extra: Partial<RefusedSubmission> = {}): RefusedSubmission => ({
  participantId: 'p1',
  matchId: 'm1',
  submissionId: 's1',
  reason: 'locked',
  at: now,
  ...extra,
})

describe('recording what the organiser refused', () => {
  it('records the reason under the submission id and keeps no entry values', () => {
    const off = reportSnapshot({ snapshot: { selfReportingEnabled: false } })

    const { outcome } = send(off)

    expect(outcome.isHandled).toBe(true)
    expect(outcome.selfReport?.refusals).toEqual([refusal({ reason: 'disabled' })])
    expect(JSON.stringify(outcome.selfReport?.refusals)).not.toContain('21')
  })

  it.each([
    ['invalid-entry', { entry: { sets: [{ a: '9', b: '9' }] } }, reportSnapshot()],
    ['has-result', {}, reportSnapshot({ match: { scoreA: '21', scoreB: '3' } })],
    ['not-your-match', { participantId: 'p3' }, reportSnapshot()],
    ['not-allowed', { action: 'accept' }, reportSnapshot()],
  ])('records %s', (reason, extra, snapshot) => {
    const { outcome } = send(snapshot, extra)

    expect(outcome.selfReport?.refusals?.[0]).toMatchObject({ reason })
  })

  it('records a refusal once when the host delivers the same submission again', () => {
    const off = reportSnapshot({ snapshot: { selfReportingEnabled: false } })
    const first = send(off)

    const again = send(first.snapshot)

    expect(again.outcome).toEqual({ isHandled: true })
  })

  it('does not record repeats of a submission that is already in the report', () => {
    const first = send(reportSnapshot())
    expect(first.outcome.selfReport?.refusals).toBeUndefined()

    const switchedOff = { ...first.snapshot, selfReportingEnabled: false }
    const repeat = send(switchedOff)

    expect(repeat.outcome).toEqual({ isHandled: true })
  })

  it('does not record a repeated confirmation after the agreement', () => {
    const reported = send(reportSnapshot())
    const confirmed = send(reported.snapshot, {
      participantId: 'p2',
      submissionId: 's2',
      action: 'confirm',
    })
    const repeat = send(confirmed.snapshot, {
      participantId: 'p2',
      submissionId: 's3',
      action: 'confirm',
    })

    expect(repeat.snapshot.selfReport?.refusals).toBeUndefined()
  })

  it('records nothing for a revoked device or an unreadable event', () => {
    const base = reportSnapshot({ snapshot: { selfReportingEnabled: false } })
    const revoked = { ...base, selfReport: { ...emptySelfReport(), revokedDeviceIds: ['d1'] } }

    expect(send(revoked).outcome.selfReport).toBeUndefined()
    expect(send(base, { submissionId: 7 }).outcome.selfReport).toBeUndefined()
  })
})

describe('the refusals are bounded', () => {
  it('keeps the newest few per participant', () => {
    const section = Array.from({ length: MAX_REFUSALS_PER_PARTICIPANT + 3 }, (_, index) =>
      refusal({ submissionId: `s${index}` }),
    ).reduce(recordRefusal, emptySelfReport())

    const ids = refusalsOf(section, 'p1').map((item) => item.submissionId)

    expect(ids).toEqual(['s3', 's4', 's5', 's6', 's7'])
  })

  it('keeps a bounded total', () => {
    const section = Array.from({ length: MAX_REFUSALS + 50 }, (_, index) =>
      refusal({ participantId: `p${index}`, submissionId: `s${index}` }),
    ).reduce(recordRefusal, emptySelfReport())

    expect(section.refusals).toHaveLength(MAX_REFUSALS)
    expect(section.refusals?.at(-1)?.participantId).toBe(`p${MAX_REFUSALS + 49}`)
  })

  it('does not drop newer refusals for a repeated one', () => {
    const section = recordRefusal(
      recordRefusal(emptySelfReport(), refusal()),
      refusal({ submissionId: 's2' }),
    )

    expect(recordRefusal(section, refusal())).toBe(section)
  })
})

describe('refusals as bookkeeping', () => {
  const section: SelfReportState = { ...emptySelfReport(), refusals: [refusal()] }

  it('stay out of files and copies, and out of a cleared tournament', () => {
    const snapshot = { ...reportSnapshot(), selfReport: section }

    expect(withoutDeviceData(snapshot).selfReport).toBeUndefined()
    expect(selfReportAfterClear(section)).toBeUndefined()
  })

  it('stay when the same tournament is imported again, and go with another one', () => {
    const current = { ...reportSnapshot(), selfReport: section }
    const incoming = { ...current, selfReport: undefined }

    expect(selfReportAfterImport(current, incoming)?.refusals).toEqual(section.refusals)
    expect(selfReportAfterImport(current, { ...incoming, id: 'other' })).toBeUndefined()
  })

  it('survive an undo that restored an older section, without duplicates', () => {
    const restored = emptySelfReport()
    const current: SelfReportState = {
      ...emptySelfReport(),
      refusals: [refusal(), refusal({ submissionId: 's2', at: atMinute(6) })],
    }

    const merged = mergeAfterUndo({ restored, applied: restored, current, at: atMinute(9) })

    expect(merged?.refusals?.map((item) => item.submissionId)).toEqual(['s1', 's2'])
    expect(mergeRefusals(merged?.refusals ?? [], current.refusals ?? [])).toEqual(merged?.refusals)
  })

  it('round-trip through the parser and drop damaged entries', () => {
    const damaged = [...(section.refusals ?? []), { ...refusal(), reason: 'nonsense' }, 5]
    const snapshot = {
      ...createEmptyTournamentSnapshot(),
      selfReport: { ...section, refusals: damaged },
    }

    const parsed = parseTournamentSnapshot(JSON.parse(JSON.stringify(snapshot)))

    expect(parsed?.selfReport?.refusals).toEqual(section.refusals)
  })
})

describe('repeats of the step that caused a conflict', () => {
  const correction = { sets: [{ a: '15', b: '21' }] }
  const reported = () => send(reportSnapshot())
  const corrected = () =>
    send(reported().snapshot, {
      participantId: 'p2',
      submissionId: 's2',
      entry: correction,
    })

  it('records the id of a reject that locked the match and is no refusal when repeated', () => {
    const rejected = send(corrected().snapshot, {
      submissionId: 's3',
      action: 'reject',
      entry: correction,
    })
    const report = rejected.snapshot.selfReport?.reports.m1
    expect(report).toMatchObject({ state: 'conflict', locked: true })
    expect(report?.superseded).toContainEqual({ by: 'p1', submissionId: 's3' })

    const repeat = send(rejected.snapshot, {
      submissionId: 's3',
      action: 'reject',
      entry: correction,
    })

    expect(repeat.outcome).toEqual({ isHandled: true })
  })

  it('treats a repeated third report that caused the conflict the same way', () => {
    const third = { submissionId: 's3', entry: { sets: [{ a: '21', b: '19' }] } }
    const conflict = send(corrected().snapshot, third)
    expect(conflict.snapshot.selfReport?.reports.m1?.state).toBe('conflict')

    expect(send(conflict.snapshot, third).outcome).toEqual({ isHandled: true })
  })

  it('still refuses a new step on the locked match', () => {
    const rejected = send(corrected().snapshot, {
      submissionId: 's3',
      action: 'reject',
      entry: correction,
    })

    const other = send(rejected.snapshot, {
      submissionId: 's4',
      action: 'reject',
      entry: correction,
    })

    expect(other.outcome.selfReport?.refusals).toEqual([
      refusal({ submissionId: 's4', reason: 'locked' }),
    ])
  })
})

describe('refusals of deleted participants', () => {
  const section: SelfReportState = {
    ...emptySelfReport(),
    refusals: [refusal(), refusal({ participantId: 'p2', submissionId: 's2' })],
  }

  it('are removed with the participant', () => {
    const kept = revokeDevicesOfRemovedParticipants(section, ['p2'], now)

    expect(kept.refusals?.map((item) => item.participantId)).toEqual(['p2'])
    expect(withoutRefusalsOfRemoved(section, ['p1', 'p2'])).toBe(section)
    expect(withoutRefusalsOfRemoved(section, [])).not.toHaveProperty('refusals')
  })
})
