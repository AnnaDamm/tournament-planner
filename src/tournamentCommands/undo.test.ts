import { describe, expect, it } from 'vitest'
import { createEmptyTournamentSnapshot } from '../domain/snapshot'
import type { Round } from '../domain/types'
import { createTournamentStore } from '../store'
import { makePlayers } from '../test/fixtures'
import { registerPendingCommit } from '../pendingCommits'
import {
  participantsUpdated,
  predictedStartsUpdated,
  roundRerolled,
  snapshotHydrated,
  teamsDrawn,
} from '../tournamentSlice'
import {
  UNDO_LIMIT,
  createUndoHistory,
  undoCheckpointed,
  undoLastChange,
  undoStepContinued,
} from '../undoHistory'
import {
  deleteAllTournamentData,
  deleteParticipant,
  deleteRound,
  importTournamentSnapshot,
  renameParticipant,
  reroll,
  saveTournamentSettings,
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

  it('labels calculating the pairings of an empty round apart from re-rolling them', () => {
    const empty = createStore([{ ...makeRound(1), matches: [] }])
    empty.dispatch(reroll(1))
    const paired = createStore([makeRound(1)])
    paired.dispatch(reroll(1))

    expect(empty.undoHistory.getEntries().map((entry) => entry.label)).toEqual([
      { kind: 'roundPaired', subject: 1 },
    ])
    expect(paired.undoHistory.getEntries().map((entry) => entry.label)).toEqual([
      { kind: 'roundRerolled', subject: 1 },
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

  it('drops the entry when the action after the checkpoint changes nothing', () => {
    const store = createStore()
    store.dispatch(undoCheckpointed({ kind: 'roundDeleted', subject: 1 }))
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    store.dispatch(snapshotHydrated(store.getState().tournament))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
  })

  it('makes a continued second action part of the same undo step', () => {
    const store = createStore([makeRound(1)])
    const original = store.getState().tournament
    const { rounds } = original
    store.dispatch(undoCheckpointed({ kind: 'roundRerolled', subject: 1 }))
    store.dispatch(teamsDrawn({ players: [...players].reverse(), rounds }))
    store.dispatch(undoStepContinued())
    store.dispatch(roundRerolled([{ ...rounds[0] }]))
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    expect(undoLast(store)).toBeDefined()
    expect(store.getState().tournament).toBe(original)
  })

  it('folds automatic predicted-start updates into the entry', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p4'))
    store.dispatch(predictedStartsUpdated([]))
    expect(store.undoHistory.getEntries()).toHaveLength(1)
    expect(undoLast(store)).toBeDefined()
    expect(store.getState().tournament.players).toHaveLength(4)
  })

  it('ends the history when a snapshot is hydrated, for example from another tab', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p1'))
    store.dispatch(snapshotHydrated({ ...store.getState().tournament, tournamentName: 'Other' }))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
  })

  it('records saved settings only when they change rounds or players', () => {
    const store = createStore()
    const settings = store.getState().tournament
    store.dispatch(saveTournamentSettings({ ...settings, tournamentName: 'Renamed' }))
    expect(store.undoHistory.getEntries()).toHaveLength(0)
    store.dispatch(
      participantsUpdated({ players: store.getState().tournament.players, rounds: [makeRound(1)] }),
    )
    store.dispatch(saveTournamentSettings({ ...store.getState().tournament, courtCount: 2 }))
    expect(store.getState().tournament.courtCount).toBe(2)
  })

  it('refuses the undo when a waiting commit changes the state first', () => {
    const store = createStore()
    store.dispatch(deleteParticipant('p4'))
    const unregister = registerPendingCommit(() => {
      store.dispatch(renameParticipant('p1', 'Late commit'))
    })
    expect(undoLast(store)).toBeUndefined()
    expect(store.getState().tournament.players).toHaveLength(3)
    unregister()
  })
})
