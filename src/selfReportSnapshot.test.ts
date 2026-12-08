import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from './domain/snapshot'
import type { SelfReportState } from './domain/types'
import { addTournament, getStoredSnapshot } from './storage'
import { createTournamentStore } from './store'
import { makePlayers } from './test/fixtures'
import { stubLocalStorage } from './test/localStorageStub'
import { makeSelfReport } from './test/selfReportFixtures'
import {
  deleteAllTournamentData,
  deleteParticipant,
  replaceTournamentWithImport,
} from './tournamentCommands'
import { serializeTournament } from './tournamentExport'
import { selfReportUpdated } from './tournamentSlice'
import { undoLastChange } from './undoHistory'

afterEach(() => vi.unstubAllGlobals())

const makeSnapshot = () => ({
  ...createEmptyTournamentSnapshot(),
  players: makePlayers(4).map(({ id, name }) => ({ id, name })),
  selfReport: makeSelfReport(),
})

const createStore = () => createTournamentStore(makeSnapshot())
type Store = ReturnType<typeof createStore>

const undoLast = (store: Store) =>
  undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)

const sectionOf = (store: Store) => store.getState().tournament.selfReport

const withRevokedDevice = (section: SelfReportState): SelfReportState => ({
  ...section,
  devices: { p1: [{ ...section.devices.p1[0], revokedAt: '2026-01-02T10:00:00.000Z' }] },
})

describe('exporting and copying a tournament with self-reporting data', () => {
  it('exports reports and log, but no devices or messages', () => {
    const snapshot = makeSnapshot()
    const text = serializeTournament(snapshot)
    expect(text).not.toContain('keyHash')
    const imported = parseTournamentSnapshot(JSON.parse(text))
    expect(imported?.selfReport).toEqual({
      devices: {},
      messages: [],
      reports: snapshot.selfReport.reports,
      log: snapshot.selfReport.log,
    })
  })

  it('does not give the devices of a file to the new tournament', () => {
    stubLocalStorage()
    const id = addTournament(makeSnapshot())
    const stored = getStoredSnapshot(id ?? '')
    expect(stored?.selfReport?.devices).toEqual({})
    expect(stored?.selfReport?.messages).toEqual([])
    expect(stored?.selfReport?.reports).toHaveProperty('m10')
  })

  it('drops the devices when the content of another tournament replaces this one', () => {
    const store = createStore()
    store.dispatch(replaceTournamentWithImport(createEmptyTournamentSnapshot()))
    expect(store.getState().tournament).not.toHaveProperty('selfReport')
  })

  it('keeps devices and messages when the same tournament is imported again', () => {
    const store = createStore()
    const file = parseTournamentSnapshot(
      JSON.parse(serializeTournament(store.getState().tournament)),
    )
    store.dispatch(replaceTournamentWithImport(file ?? createEmptyTournamentSnapshot()))
    expect(sectionOf(store)).toEqual(makeSelfReport())
  })
})

describe('undo and self-reporting data', () => {
  it('keeps the history through bookkeeping and never undoes the bookkeeping', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p4'))
    const revoked = withRevokedDevice(makeSelfReport())
    store.dispatch(selfReportUpdated(revoked))
    expect(store.undoHistory.getEntries()).toHaveLength(1)

    expect(undoLast(store)).toBeDefined()
    expect(store.getState().tournament.players).toHaveLength(4)
    expect(sectionOf(store)).toEqual(revoked)
  })

  it('can still undo the step before, after bookkeeping changed the latest one', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p4'))
    store.dispatch(deleteParticipant('p3'))
    const revoked = withRevokedDevice(makeSelfReport())
    store.dispatch(selfReportUpdated(revoked))

    expect(undoLast(store)).toBeDefined()
    expect(undoLast(store)).toBeDefined()
    expect(store.getState().tournament.players).toHaveLength(4)
    expect(sectionOf(store)).toEqual(revoked)
  })

  it('brings the section back when deleting all data is undone', () => {
    const store = createStore()
    store.dispatch(deleteAllTournamentData())
    expect(store.getState().tournament).not.toHaveProperty('selfReport')
    undoLast(store)
    expect(sectionOf(store)).toEqual(makeSelfReport())
  })

  it('does not make a device valid again that was revoked after an import', () => {
    const store = createStore()
    store.dispatch(replaceTournamentWithImport(store.getState().tournament))
    store.dispatch(selfReportUpdated(withRevokedDevice(makeSelfReport())))
    expect(undoLast(store)).toBeDefined()
    expect(sectionOf(store)?.devices.p1[0].revokedAt).toBe('2026-01-02T10:00:00.000Z')
  })
})
