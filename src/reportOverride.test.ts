import { describe, expect, it } from 'vitest'
import { MAX_LOG_ENTRIES_PER_MATCH } from './domain/selfReport/limits'
import { parseTournamentSnapshot } from './domain/snapshot'
import type { MatchReport, ReportSubmission } from './domain/types'
import { registerPendingCommit } from './pendingCommits'
import { createTournamentStore, type AppStore } from './store'
import { reportSnapshot, WIN_A } from './test/reportMachine'
import {
  overrideReport,
  saveTournamentSettings,
  toggleParticipantWithdrawal,
  updateRoundMatch,
} from './tournamentCommands'
import { pickTournamentSettings } from './domain/settings'
import { selfReportUpdated } from './tournamentSlice'
import { undoLastChange } from './undoHistory'
import { emptySelfReport } from './domain/selfReport/merge'

const submission: ReportSubmission = {
  side: 'a',
  by: 'p1',
  entry: WIN_A,
  at: '2026-01-01T10:01:00.000Z',
  submissionId: 's1',
}

const reported: MatchReport = { state: 'reported', first: submission }

const storeWith = (report?: MatchReport) => {
  const reports: Record<string, MatchReport> = report ? { m1: report } : {}
  const selfReport = { ...emptySelfReport(), reports }
  return createTournamentStore(reportSnapshot({ snapshot: { selfReport } }))
}

const reportOf = (store: AppStore) => store.getState().tournament.selfReport?.reports.m1

const actionsOf = (store: AppStore) =>
  store.getState().tournament.selfReport?.log.map((entry) => entry.action)

const undo = (store: AppStore) =>
  undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)

describe('override commands', () => {
  it('locks and unlocks a match without a report and logs both', () => {
    const store = createTournamentStore(reportSnapshot())

    store.dispatch(overrideReport('m1', 'lock'))
    expect(reportOf(store)).toEqual({ state: 'open', locked: true, lockedByOrganiser: true })

    store.dispatch(overrideReport('m1', 'unlock'))
    expect(reportOf(store)).toBeUndefined()
    expect(actionsOf(store)).toEqual(['lock', 'unlock'])
  })

  it('discards a report', () => {
    const store = storeWith(reported)

    store.dispatch(overrideReport('m1', 'discard'))

    expect(reportOf(store)).toBeUndefined()
    expect(actionsOf(store)).toEqual(['discard'])
  })

  it('produces states that survive storing', () => {
    const store = storeWith(reported)

    store.dispatch(overrideReport('m1', 'lock'))

    const stored = JSON.parse(JSON.stringify(store.getState().tournament))
    expect(parseTournamentSnapshot(stored)?.selfReport?.reports.m1).toEqual(reportOf(store))
  })

  it('changes nothing for an unknown match or an action without effect', () => {
    const store = storeWith()
    const before = store.getState().tournament

    store.dispatch(overrideReport('unknown', 'lock'))
    store.dispatch(overrideReport('m1', 'unlock'))
    store.dispatch(overrideReport('m1', 'discard'))

    expect(store.getState().tournament).toBe(before)
  })

  it('stores a score that is still being typed first', () => {
    const store = storeWith(reported)
    const unregister = registerPendingCommit(() => {
      const [match] = store.getState().tournament.rounds[0].matches
      const scored = { ...match, sets: [{ a: '21', b: '3' }], scoreA: '21', scoreB: '3' }
      store.dispatch(updateRoundMatch(0, scored))
    })

    store.dispatch(overrideReport('m1', 'lock'))
    unregister()

    expect(reportOf(store)?.state).toBe('closed')
    expect(actionsOf(store)).toEqual(['organiserResult', 'lock'])
  })

  it('keeps only the newest log entries of a match', () => {
    const store = storeWith()

    for (let round = 0; round < MAX_LOG_ENTRIES_PER_MATCH; round += 1) {
      store.dispatch(overrideReport('m1', 'lock'))
      store.dispatch(overrideReport('m1', 'unlock'))
    }

    expect(actionsOf(store)).toHaveLength(MAX_LOG_ENTRIES_PER_MATCH)
    expect(actionsOf(store)?.at(-1)).toBe('unlock')
  })
})

describe('overrides and undo', () => {
  it.each([
    ['lock', reported],
    ['unlock', { ...reported, locked: true, lockedByOrganiser: true }],
    ['discard', reported],
  ] as const)('ends the history on %s, so undo cannot take it back', (type, report) => {
    const store = storeWith(report)
    store.dispatch(toggleParticipantWithdrawal('p3'))
    expect(store.undoHistory.getEntries()).toHaveLength(1)

    store.dispatch(overrideReport('m1', type))
    const overridden = store.getState().tournament

    expect(store.undoHistory.getEntries()).toHaveLength(0)
    expect(undo(store)).toBeUndefined()
    expect(store.getState().tournament).toBe(overridden)
  })

  it('keeps the history when only bookkeeping arrives', () => {
    const store = storeWith()
    store.dispatch(toggleParticipantWithdrawal('p3'))

    store.dispatch(selfReportUpdated({ ...emptySelfReport(), reports: { m1: reported } }))

    expect(store.undoHistory.getEntries()).toHaveLength(1)
  })

  it('keeps an override through the undo of a later action', () => {
    const store = storeWith(reported)
    store.dispatch(overrideReport('m1', 'discard'))
    store.dispatch(toggleParticipantWithdrawal('p2'))

    undo(store)

    expect(reportOf(store)).toBeUndefined()
  })
})

describe('the report time limit', () => {
  it('is saved and removed with the settings', () => {
    const store = storeWith()
    const settings = pickTournamentSettings(store.getState().tournament)

    store.dispatch(saveTournamentSettings({ ...settings, reportOverdueMinutes: 25 }))
    expect(store.getState().tournament.reportOverdueMinutes).toBe(25)

    store.dispatch(saveTournamentSettings({ ...settings, reportOverdueMinutes: undefined }))
    expect(store.getState().tournament.reportOverdueMinutes).toBeUndefined()
  })
})
