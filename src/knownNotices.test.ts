import { describe, expect, it } from 'vitest'
import { emptySelfReport } from './domain/selfReport/merge'
import { getOrganiserNotices } from './domain/selfReport/organiserNotices'
import type { TournamentSnapshot } from './domain/types'
import { noticeKey, noticeMemory, type NoticeList } from './live/noticeMemory'
import { createTournamentStore, type AppStore } from './store'
import { reportSnapshot, WIN_A } from './test/reportMachine'
import { deleteAllTournamentData, replaceTournamentWithImport } from './tournamentCommands'
import { selfReportUpdated } from './tournamentSlice'
import { undoLastChange } from './undoHistory'

const lists: NoticeList[] = ['read', 'hidden', 'notified']

/** A confirmed match and a conflict; the prefix keeps the memories of the tests apart. */
const withNotices = (prefix: string): TournamentSnapshot => {
  const at = '2026-01-01T10:05:00.000Z'
  const first = { side: 'a' as const, by: 'p1', entry: WIN_A, at, submissionId: `${prefix}-s1` }
  const selfReport = {
    ...emptySelfReport(),
    reports: { m1: { state: 'conflict' as const, first, locked: true as const } },
    log: [
      {
        at,
        matchId: `${prefix}-m0`,
        action: 'confirm' as const,
        actor: { kind: 'organiser' as const },
      },
    ],
  }
  return reportSnapshot({ snapshot: { selfReport } })
}

const knownCounts = (store: AppStore) => {
  const { id, selfReport } = store.getState().tournament
  const { open, news } = getOrganiserNotices(selfReport)
  const notices = [...open, ...news]
  const isKnown = (noticeId: string) =>
    lists.every((list) => noticeMemory.has(list, noticeKey(id, noticeId)))
  return { all: notices.length, known: notices.filter((notice) => isKnown(notice.id)).length }
}

const undo = (store: AppStore) =>
  undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)

describe('content that arrives as a whole', () => {
  it('is no news after an import', () => {
    const store = createTournamentStore(reportSnapshot())

    store.dispatch(replaceTournamentWithImport(withNotices('import')))

    expect(knownCounts(store)).toEqual({ all: 2, known: 2 })
  })

  it('is no news when "delete all data" is undone', () => {
    const store = createTournamentStore(withNotices('clear'))

    store.dispatch(deleteAllTournamentData())
    undo(store)

    expect(knownCounts(store)).toEqual({ all: 2, known: 2 })
  })

  it('leaves a report that arrived between an import and its undo as news', () => {
    const store = createTournamentStore(reportSnapshot())
    store.dispatch(replaceTournamentWithImport(withNotices('between')))
    const section = store.getState().tournament.selfReport ?? emptySelfReport()
    const arrived = {
      at: '2026-01-01T10:20:00.000Z',
      matchId: 'arrived-m2',
      action: 'confirm' as const,
      actor: { kind: 'player' as const, id: 'p2' },
    }

    store.dispatch(selfReportUpdated({ ...section, log: [...section.log, arrived] }))
    undo(store)

    expect(knownCounts(store)).toEqual({ all: 1, known: 0 })
  })

  it('leaves what was still unseen before an import of the same content', () => {
    const store = createTournamentStore(withNotices('again'))

    store.dispatch(replaceTournamentWithImport(store.getState().tournament))

    expect(knownCounts(store)).toEqual({ all: 2, known: 0 })
  })

  it('leaves what a tournament reports itself as news', () => {
    const store = createTournamentStore(withNotices('own'))

    expect(knownCounts(store)).toEqual({ all: 2, known: 0 })
  })
})
