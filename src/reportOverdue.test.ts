import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptySelfReport } from './domain/selfReport/merge'
import { getOrganiserNotices } from './domain/selfReport/organiserNotices'
import { parseTournamentSnapshot } from './domain/snapshot'
import { applyInboxEvent } from './live/applyInboxEvent'
import { overdueCheckIntervalMs, watchOverdueReports } from './live/watchOverdueReports'
import { createTournamentStore, type AppStore } from './store'
import { atMinute, playerEvent, reportSnapshot, run, WIN_A, WIN_B } from './test/reportMachine'
import { checkOverdueReports, toggleParticipantWithdrawal } from './tournamentCommands'
import type { TournamentSnapshot } from './tournamentTypes'
import { undoLastChange } from './undoHistory'

/** p1 reported at minute 1; the limit is 10 minutes. */
const waitingSnapshot = (): TournamentSnapshot => {
  const report = run([playerEvent('report', 'p1', WIN_A)])
  if (!report) {
    throw new Error('The report was refused')
  }
  const selfReport = { ...emptySelfReport(), reports: { m1: report } }
  return reportSnapshot({ snapshot: { selfReport } })
}

/** The other side answers now with other values, as the host's inbox delivers it. */
const correctionBy = (store: AppStore, participantId: string) => {
  const data = {
    tournamentId: store.getState().tournament.id,
    participantId,
    deviceId: `device-${participantId}`,
    matchId: 'm1',
    submissionId: 'correction',
    action: 'report',
    entry: WIN_B,
    at: new Date().toISOString(),
  }
  return { event: 'report', data: JSON.stringify(data) }
}

const reload = (store: AppStore) => {
  const stored: unknown = JSON.parse(JSON.stringify(store.getState().tournament))
  const parsed = parseTournamentSnapshot(stored)
  if (!parsed) {
    throw new Error('The stored tournament was not accepted')
  }
  return createTournamentStore(parsed)
}

const watch = (store: AppStore) => {
  const controller = new AbortController()
  watchOverdueReports(() => store.dispatch(checkOverdueReports()), controller.signal)
  return controller
}

const wait = (minutes: number) => vi.advanceTimersByTime(minutes * 60_000)

const overdueNotices = (store: AppStore) =>
  getOrganiserNotices(store.getState().tournament.selfReport).news.filter(
    (notice) => notice.kind === 'overdue',
  )

const reportOf = (store: AppStore) => store.getState().tournament.selfReport?.reports.m1

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(atMinute(1)))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('time limit for player reports', () => {
  it('notifies once when the limit has run out', () => {
    const store = createTournamentStore(waitingSnapshot())
    watch(store)

    wait(9)
    expect(overdueNotices(store)).toHaveLength(0)

    wait(1)
    expect(overdueNotices(store)).toHaveLength(1)
    expect(reportOf(store)?.overdueNotifiedAt).toBe(atMinute(11))

    wait(30)
    expect(overdueNotices(store)).toHaveLength(1)
  })

  it('keeps counting from the stored time over a reload and notifies only once', () => {
    const first = createTournamentStore(waitingSnapshot())
    const firstWatch = watch(first)
    wait(5)
    firstWatch.abort()

    const second = reload(first)
    const secondWatch = watch(second)
    wait(5)
    expect(overdueNotices(second)).toHaveLength(1)
    secondWatch.abort()

    const third = reload(second)
    watch(third)
    wait(30)
    expect(overdueNotices(third)).toHaveLength(1)
  })

  it('waits one interval after a sleep, so the inbox can deliver answers first', () => {
    const store = createTournamentStore(waitingSnapshot())
    watch(store)

    vi.setSystemTime(new Date(atMinute(60)))
    vi.advanceTimersByTime(overdueCheckIntervalMs)
    expect(overdueNotices(store)).toHaveLength(0)

    vi.advanceTimersByTime(overdueCheckIntervalMs)
    expect(overdueNotices(store)).toHaveLength(1)
  })

  it('stops checking once another tab takes over', () => {
    const store = createTournamentStore(waitingSnapshot())
    watch(store).abort()

    wait(30)

    expect(overdueNotices(store)).toHaveLength(0)
  })

  it('reminds again about an unanswered correction', () => {
    const store = createTournamentStore(waitingSnapshot())
    watch(store)
    wait(11)

    applyInboxEvent(store, correctionBy(store, 'p2'))
    expect(reportOf(store)?.overdueNotifiedAt).toBeUndefined()
    wait(11)

    expect(reportOf(store)?.state).toBe('corrected')
    expect(overdueNotices(store)).toHaveLength(2)
  })

  it('does nothing without a limit', () => {
    const store = createTournamentStore({ ...waitingSnapshot(), reportOverdueMinutes: undefined })
    const before = store.getState().tournament
    watch(store)

    wait(60)

    expect(store.getState().tournament).toBe(before)
  })

  it('keeps the undo history', () => {
    const store = createTournamentStore(waitingSnapshot())
    store.dispatch(toggleParticipantWithdrawal('p3'))
    watch(store)
    wait(10)
    expect(store.undoHistory.getEntries()).toHaveLength(1)

    undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)

    const players = store.getState().tournament.players
    expect(players.find((player) => player.id === 'p3')?.withdrawn).toBeFalsy()
    expect(reportOf(store)?.overdueNotifiedAt).toBeDefined()
  })
})
