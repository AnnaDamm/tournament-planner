import { describe, expect, it } from 'vitest'
import { processInboxEvent } from './domain/selfReport/inboxEvents'
import type { MatchReport } from './domain/types'
import { applyInboxEvent } from './live/applyInboxEvent'
import { registerPendingCommit } from './pendingCommits'
import { createTournamentStore, type AppStore } from './store'
import { deleteRound, toggleParticipantWithdrawal, updateRoundMatch } from './tournamentCommands'
import { reportSnapshot, score, WIN_A, WIN_B } from './test/reportMachine'
import { undoLastChange } from './undoHistory'

let nextSubmission = 0

type Sent = { action: string; by: string; entry?: unknown; extra?: Record<string, unknown> }

const reportEvent = (store: AppStore, { action, by, entry, extra }: Sent) => {
  nextSubmission += 1
  const data = {
    tournamentId: store.getState().tournament.id,
    participantId: by,
    deviceId: `device-${by}`,
    matchId: 'm1',
    submissionId: `s${nextSubmission}`,
    action,
    entry,
    at: '2026-01-01T10:05:00.000Z',
    ...extra,
  }
  return { event: 'report', data: JSON.stringify(data) }
}

const send = (store: AppStore, sent: Sent) => applyInboxEvent(store, reportEvent(store, sent))

const matchOf = (store: AppStore) => store.getState().tournament.rounds[0].matches[0]

const reportOf = (store: AppStore): MatchReport | undefined =>
  store.getState().tournament.selfReport?.reports.m1

const actionsOf = (store: AppStore) =>
  store.getState().tournament.selfReport?.log.map((entry) => entry.action)

const agree = (store: AppStore) => {
  send(store, { action: 'report', by: 'p1', entry: WIN_A })
  send(store, { action: 'confirm', by: 'p2', entry: WIN_A })
}

const typeScore = (store: AppStore, a: string, b: string) => {
  const match = { ...matchOf(store), sets: [{ a, b }], scoreA: a, scoreB: b }
  store.dispatch(updateRoundMatch(0, match))
}

const undo = (store: AppStore) =>
  undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)

describe('reports in the organiser inbox', () => {
  it('stores a confirmed result like a typed score', () => {
    const store = createTournamentStore(reportSnapshot())

    agree(store)

    expect(matchOf(store)).toMatchObject({ scoreA: '21', scoreB: '15' })
    expect(reportOf(store)?.state).toBe('confirmed')
    expect(actionsOf(store)).toEqual(['report', 'confirm'])
  })

  it('stores an accepted correction', () => {
    const store = createTournamentStore(reportSnapshot())

    send(store, { action: 'report', by: 'p1', entry: WIN_A })
    send(store, { action: 'report', by: 'p2', entry: WIN_B })
    send(store, { action: 'accept', by: 'p1', entry: WIN_B })

    expect(matchOf(store)).toMatchObject({ scoreA: '12', scoreB: '21' })
    expect(reportOf(store)?.state).toBe('accepted')
  })

  it('changes nothing when events arrive again', () => {
    const store = createTournamentStore(reportSnapshot())
    const events = [
      reportEvent(store, { action: 'report', by: 'p1', entry: WIN_A }),
      reportEvent(store, { action: 'confirm', by: 'p2', entry: WIN_A }),
    ]
    events.forEach((event) => applyInboxEvent(store, event))
    const settled = store.getState().tournament

    const handled = events.map((event) => applyInboxEvent(store, event))

    expect(handled).toEqual([true, true])
    expect(store.getState().tournament).toBe(settled)
  })

  it('drops a report of a revoked phone', () => {
    const selfReport = {
      devices: {},
      reports: {},
      log: [],
      messages: [],
      revokedDeviceIds: ['device-p1'],
    }
    const store = createTournamentStore(reportSnapshot({ snapshot: { selfReport } }))

    expect(send(store, { action: 'report', by: 'p1', entry: WIN_A })).toBe(true)

    expect(reportOf(store)).toBeUndefined()
  })

  it('keeps the events of another tournament in the inbox', () => {
    const snapshot = reportSnapshot()

    const outcome = processInboxEvent(
      snapshot,
      { kind: 'report', data: { tournamentId: 'other', participantId: 'p1', deviceId: 'd' } },
      '2026-01-01T10:00:00.000Z',
    )

    expect(outcome).toEqual({ isHandled: false })
  })

  it('stores a score still being typed before the report is judged', () => {
    const store = createTournamentStore(reportSnapshot())
    send(store, { action: 'report', by: 'p1', entry: WIN_A })
    const unregister = registerPendingCommit(() => typeScore(store, '5', '21'))

    send(store, { action: 'confirm', by: 'p2', entry: WIN_A })
    unregister()

    expect(matchOf(store)).toMatchObject({ scoreA: '5', scoreB: '21' })
    expect(reportOf(store)?.state).toBe('closed')
  })
})

describe('organiser edits and reports', () => {
  it('closes a report when the organiser enters the score', () => {
    const store = createTournamentStore(reportSnapshot())
    send(store, { action: 'report', by: 'p1', entry: WIN_A })

    typeScore(store, '3', '21')

    expect(reportOf(store)?.state).toBe('closed')
    expect(actionsOf(store)).toEqual(['report', 'organiserResult'])
  })

  it('closes a confirmed report when the organiser changes the result', () => {
    const store = createTournamentStore(reportSnapshot())
    agree(store)

    typeScore(store, '21', '19')

    expect(reportOf(store)?.state).toBe('closed')
  })

  it('opens the match again when the organiser clears the result', () => {
    const store = createTournamentStore(reportSnapshot())
    agree(store)

    typeScore(store, '', '')

    expect(reportOf(store)).toBeUndefined()
  })

  it('ignores a commit that does not change the score', () => {
    const store = createTournamentStore(reportSnapshot())
    send(store, { action: 'report', by: 'p1', entry: WIN_A })
    const report = reportOf(store)

    typeScore(store, '', '')

    expect(reportOf(store)).toBe(report)
  })

  it('restores the report when an automatic walkover is undone', () => {
    const store = createTournamentStore(reportSnapshot())
    send(store, { action: 'report', by: 'p1', entry: score(21, 15) })
    const report = reportOf(store)

    store.dispatch(toggleParticipantWithdrawal('p2'))

    expect(matchOf(store).walkover).toBe('a')
    expect(reportOf(store)?.state).toBe('closed')

    undo(store)

    expect(matchOf(store).walkover).toBeUndefined()
    expect(reportOf(store)).toBe(report)
    expect(actionsOf(store)).not.toContain('discard')
  })

  it('restores the report of a deleted match when the deletion is undone', () => {
    const store = createTournamentStore(reportSnapshot())
    send(store, { action: 'report', by: 'p1', entry: WIN_A })
    const report = reportOf(store)

    store.dispatch(deleteRound(1))
    undo(store)

    expect(reportOf(store)).toBe(report)
  })

  it('clears the report of a deleted match within the same undo step', () => {
    const store = createTournamentStore(reportSnapshot())
    send(store, { action: 'report', by: 'p1', entry: WIN_A })

    store.dispatch(deleteRound(1))

    expect(reportOf(store)).toBeUndefined()
    expect(actionsOf(store)).toEqual(['report', 'pairingChanged'])
    expect(store.undoHistory.getEntries()).toHaveLength(1)
  })
})
