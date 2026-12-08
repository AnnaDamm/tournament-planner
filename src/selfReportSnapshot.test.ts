import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptySelfReport } from './domain/selfReport/merge'
import { createEmptyTournamentSnapshot, parseTournamentSnapshot } from './domain/snapshot'
import type { SelfReportState } from './domain/types'
import { addTournament, getStoredSnapshot } from './storage'
import { createTournamentStore } from './store'
import { makePlayers } from './test/fixtures'
import { stubLocalStorage } from './test/localStorageStub'
import { makeDevice, makeSelfReport } from './test/selfReportFixtures'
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

const revokedAt = '2026-01-02T10:00:00.000Z'

const withRevokedDevice = (section: SelfReportState): SelfReportState => ({
  ...section,
  devices: { p1: [{ ...section.devices.p1[0], revokedAt }] },
  revokedDeviceIds: ['d1'],
})

/** A phone paired, a report, a log entry and a message that arrive later. */
const withNewArrivals = (section: SelfReportState | undefined): SelfReportState => {
  const base = section ?? emptySelfReport()
  return {
    ...base,
    devices: { ...base.devices, p2: [makeDevice('d9')] },
    reports: { ...base.reports, m11: { state: 'open', locked: true } },
    log: [
      ...base.log,
      { at: revokedAt, actor: { kind: 'organiser' }, action: 'lock', matchId: 'm11' },
    ],
    messages: [...base.messages, { id: 'n9', to: 'p2', text: 'Hi', sentAt: revokedAt }],
  }
}

const expectArrivals = (section: SelfReportState | undefined) => {
  expect(section?.devices.p2).toEqual([makeDevice('d9')])
  expect(section?.reports).toHaveProperty('m11')
  expect(section?.log.map((entry) => entry.matchId)).toContain('m11')
  expect(section?.messages.map((message) => message.id)).toContain('n9')
}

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
      revokedDeviceIds: [],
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

  it('revokes the devices when the content of another tournament replaces this one', () => {
    const store = createStore()
    store.dispatch(replaceTournamentWithImport(createEmptyTournamentSnapshot()))
    expect(sectionOf(store)).toEqual({ ...emptySelfReport(), revokedDeviceIds: ['d1'] })

    expect(undoLast(store)).toBeDefined()
    expect(sectionOf(store)?.devices.p1[0].revokedAt).toBeDefined()
  })

  it('revokes the device of a participant that an import of this tournament drops', () => {
    const store = createStore()
    const current = store.getState().tournament
    const players = current.players.filter((player) => player.id !== 'p1')
    store.dispatch(replaceTournamentWithImport({ ...current, players }))
    expect(sectionOf(store)?.revokedDeviceIds).toEqual(['d1'])

    expect(undoLast(store)).toBeDefined()
    expect(sectionOf(store)?.devices.p1[0].revokedAt).toBeDefined()
  })

  it('revokes the device of a participant that an undo takes away again', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p4'))
    const joined = { ...emptySelfReport(), devices: { p9: [makeDevice('d9')] } }
    store.dispatch(selfReportUpdated(joined))

    expect(undoLast(store)).toBeDefined()
    expect(sectionOf(store)?.devices.p9[0].revokedAt).toBeDefined()
    expect(sectionOf(store)?.revokedDeviceIds).toEqual(['d9'])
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

  it('revokes every device when all data is deleted, also after undoing that', () => {
    const store = createStore()
    store.dispatch(deleteAllTournamentData())
    expect(sectionOf(store)).toEqual({ ...emptySelfReport(), revokedDeviceIds: ['d1'] })

    undoLast(store)
    const original = makeSelfReport()
    expect(sectionOf(store)?.reports).toEqual(original.reports)
    expect(sectionOf(store)?.messages).toEqual(original.messages)
    expect(sectionOf(store)?.devices.p1[0].revokedAt).toBeDefined()
    expect(sectionOf(store)?.revokedDeviceIds).toEqual(['d1'])
    expect(parseTournamentSnapshot(store.getState().tournament)?.selfReport).toEqual(
      sectionOf(store),
    )
  })

  it('revokes the devices of a deleted participant, also after undoing that', () => {
    const store = createTournamentStore({
      ...makeSnapshot(),
      selfReport: { ...makeSelfReport(), devices: { p4: [makeDevice('d4')] } },
    })
    store.dispatch(deleteParticipant('p4'))
    expect(sectionOf(store)?.revokedDeviceIds).toEqual(['d4'])
    expect(undoLast(store)).toBeDefined()
    expect(store.getState().tournament.players).toHaveLength(4)
    expect(sectionOf(store)?.devices.p4[0].revokedAt).toBeDefined()
  })

  it('does not make a device valid again that was revoked after an import', () => {
    const store = createStore()
    store.dispatch(replaceTournamentWithImport(store.getState().tournament))
    store.dispatch(selfReportUpdated(withRevokedDevice(makeSelfReport())))
    expect(undoLast(store)).toBeDefined()
    expect(sectionOf(store)?.devices.p1[0].revokedAt).toBe(revokedAt)
    expect(sectionOf(store)?.revokedDeviceIds).toEqual(['d1'])
  })

  it('does not bring back a revoked device whose registration was trimmed away', () => {
    const store = createStore()
    store.dispatch(replaceTournamentWithImport(store.getState().tournament))
    const current = sectionOf(store) ?? emptySelfReport()
    const replacements = ['d2', 'd3', 'd4'].map((id) => makeDevice(id))
    store.dispatch(
      selfReportUpdated({ ...current, devices: { p1: replacements }, revokedDeviceIds: ['d1'] }),
    )
    expect(undoLast(store)).toBeDefined()
    const ids = sectionOf(store)?.devices.p1.map((device) => device.deviceId)
    expect(ids).toEqual(['d2', 'd3', 'd4'])
    expect(sectionOf(store)?.revokedDeviceIds).toEqual(['d1'])
  })

  it.each([
    ['an import', replaceTournamentWithImport(createEmptyTournamentSnapshot())],
    ['deleting all data', deleteAllTournamentData()],
  ])('keeps what arrived after %s when it is undone', (_name, command) => {
    const store = createStore()
    store.dispatch(command)
    store.dispatch(selfReportUpdated(withNewArrivals(sectionOf(store))))

    expect(undoLast(store)).toBeDefined()
    expectArrivals(sectionOf(store))
    expect(sectionOf(store)?.devices.p1[0].deviceId).toBe('d1')
    expect(sectionOf(store)?.reports).toHaveProperty('m10')
  })

  it('drops the reports that came with an import when it is undone', () => {
    const store = createStore()
    const file = {
      ...createEmptyTournamentSnapshot(),
      selfReport: {
        ...emptySelfReport(),
        reports: { m77: { state: 'open' as const, locked: true as const } },
      },
    }
    store.dispatch(replaceTournamentWithImport(file))
    store.dispatch(selfReportUpdated(withNewArrivals(sectionOf(store))))

    expect(undoLast(store)).toBeDefined()
    expectArrivals(sectionOf(store))
    expect(sectionOf(store)?.reports).not.toHaveProperty('m77')
  })
})
