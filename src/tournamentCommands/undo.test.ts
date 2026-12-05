import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { Round } from '../domain/types'
import { createTournamentStore } from '../store'
import { makePlayers } from '../test/fixtures'
import { UNDO_LIMIT, createUndoHistory, undoLastChange } from '../undoHistory'
import {
  deleteAllTournamentData,
  deleteParticipant,
  deleteRound,
  importTournamentSnapshot,
  renameParticipant,
  replaceTournamentWithImport,
  toggleParticipantWithdrawal,
  updateRoundMatch,
} from '.'

const undoLast = (store: ReturnType<typeof createStore>) =>
  undoLastChange(store.undoHistory, store.dispatch, () => store.getState().tournament)

const players = makePlayers(4).map(({ id, name }) => ({ id, name }))

const makeRound = (number: number): Round => ({
  number,
  phaseId: 'phase-1',
  format: { winningGames: 1 },
  matches: [
    { id: `m${number}0`, a: 'p1', b: 'p2', scoreA: '', scoreB: '' },
    { id: `m${number}1`, a: 'p3', b: 'p4', scoreA: '', scoreB: '' },
  ],
})

const createStore = (rounds: Round[] = []) =>
  createTournamentStore({ ...createEmptyTournamentSnapshot(), courtCount: 1, players, rounds })

describe('undo history', () => {
  it('cannot undo after a later score edit, which would be lost', () => {
    const store = createStore([makeRound(1)])
    store.dispatch(deleteParticipant('p4'))
    const [match] = store.getState().tournament.rounds[0].matches
    store.dispatch(updateRoundMatch(0, { ...match, scoreA: '1', scoreB: '0' }))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
    expect(undoLast(store)).toBeUndefined()
    expect(store.getState().tournament.rounds[0].matches[0].scoreA).toBe('1')
  })

  it('drops stale entries when the tournament changes by other means', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p1'))
    store.dispatch(renameParticipant('p2', 'Anna'))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
  })

  it('undoes a delete right after it and two destructive actions in a row', () => {
    const store = createStore()
    const original = store.getState().tournament
    store.dispatch(deleteParticipant('p1'))
    expect(undoLast(store)).toBeDefined()
    expect(store.getState().tournament).toBe(original)

    store.dispatch(deleteParticipant('p1'))
    store.dispatch(deleteParticipant('p2'))
    expect(undoLast(store)).toBeDefined()
    expect(undoLast(store)).toBeDefined()
    expect(store.getState().tournament).toBe(original)
  })

  it('starts empty for a new store, so a tournament switch clears it', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p1'))
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    expect(createStore().undoHistory.getEntries()).toHaveLength(0)
  })

  it('pushes the snapshot from before deleting a participant and restores it', () => {
    const store = createStore()
    const before = store.getState().tournament
    store.dispatch(deleteParticipant('p2'))
    expect(store.getState().tournament.players).toHaveLength(3)
    const [entry] = store.undoHistory.getEntries()
    expect(entry.label).toEqual({ kind: 'participantDeleted', subject: 'Player B' })
    expect(entry.snapshot).toBe(before)

    undoLast(store)
    expect(store.getState().tournament).toBe(before)
    expect(store.undoHistory.getEntries()).toHaveLength(0)
  })

  it('pushes for deleting a round', () => {
    const store = createStore([makeRound(1)])
    store.dispatch(deleteRound(1))
    expect(store.undoHistory.getEntries().map((entry) => entry.label.kind)).toEqual([
      'roundDeleted',
    ])
  })

  it('pushes when a participant withdraws; returning is a later change that ends the history', () => {
    const store = createStore()
    store.dispatch(toggleParticipantWithdrawal('p1'))
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    store.dispatch(toggleParticipantWithdrawal('p1'))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
  })

  it('pushes for deleting all data and for a user import, not for live sync', () => {
    const store = createStore()
    const incoming = { ...createEmptyTournamentSnapshot(), players }
    store.dispatch(importTournamentSnapshot(incoming))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
    store.dispatch(replaceTournamentWithImport(incoming))
    store.dispatch(deleteAllTournamentData())
    expect(store.undoHistory.getEntries().map((entry) => entry.label.kind)).toEqual([
      'snapshotImported',
      'tournamentCleared',
    ])
  })

  it('does not push for score edits or renames', () => {
    const store = createStore([makeRound(1)])
    const [match] = store.getState().tournament.rounds[0].matches
    store.dispatch(updateRoundMatch(0, { ...match, scoreA: '1', scoreB: '0' }))
    store.dispatch(renameParticipant('p1', 'Anna'))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
  })

  it('undoes several actions one after the other', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p1'))
    store.dispatch(deleteParticipant('p2'))
    undoLast(store)
    expect(store.getState().tournament.players).toHaveLength(3)
    undoLast(store)
    expect(store.getState().tournament.players).toHaveLength(4)
    expect(undoLast(store)).toBeUndefined()
  })

  it('keeps only the latest entries', () => {
    const history = createUndoHistory()
    const snapshot = createEmptyTournamentSnapshot()
    for (let index = 0; index < UNDO_LIMIT + 5; index += 1) {
      history.push({ label: { kind: 'roundDeleted', subject: index }, snapshot: { ...snapshot } })
    }
    const entries = history.getEntries()
    expect(entries).toHaveLength(UNDO_LIMIT)
    expect(entries.at(-1)?.label.subject).toBe(UNDO_LIMIT + 4)
  })

  it('notifies subscribers and returns a stable array between changes', () => {
    const history = createUndoHistory()
    let calls = 0
    const unsubscribe = history.subscribe(() => {
      calls += 1
    })
    history.push({ label: { kind: 'teamsDrawn' }, snapshot: createEmptyTournamentSnapshot() })
    expect(calls).toBe(1)
    expect(history.getEntries()).toBe(history.getEntries())
    unsubscribe()
    history.pop()
    expect(calls).toBe(1)
  })
})
