import { createAction, type Dispatch, type Middleware, type UnknownAction } from '@reduxjs/toolkit'
import type { TournamentSnapshot } from './tournamentTypes'
import { predictedStartsUpdated, snapshotHydrated } from './tournamentSlice'

export const UNDO_LIMIT = 20

export type UndoKind =
  | 'participantDeleted'
  | 'participantWithdrawn'
  | 'participantsReseeded'
  | 'roundDeleted'
  | 'roundRerolled'
  | 'settingsSaved'
  | 'teamsDrawn'
  | 'tournamentCleared'
  | 'snapshotImported'

/** What the user did; `subject` is the participant name or round number shown in the message. */
export type UndoLabel = {
  kind: UndoKind
  subject?: string | number
}

/**
 * The snapshot from before a destructive action. Snapshots are immutable and structurally
 * shared. `post` is the state right after the action: the entry can only be undone while the
 * tournament still is in that state, otherwise the undo would discard later edits. It is set
 * in place (not a new entry) so the toast does not mistake it for a new action.
 */
export type UndoEntry = {
  label: UndoLabel
  snapshot: TournamentSnapshot
  post?: TournamentSnapshot
}

export type UndoHistory = {
  /** The same array until the history changes, so it works with useSyncExternalStore. */
  getEntries: () => readonly UndoEntry[]
  push: (entry: UndoEntry) => void
  pop: () => UndoEntry | undefined
  clear: () => void
  /** Runs an undo without it counting as a foreign change. */
  runUndo: (run: () => void) => void
  /**
   * Reports a state change made by an action: the one right after a checkpoint belongs to its
   * entry, an automatic follow-up (adopt) is folded into the latest entry, anything else makes
   * the entries stale and drops them.
   */
  observeChange: (before: TournamentSnapshot, after: TournamentSnapshot, adopt: boolean) => void
  subscribe: (listener: () => void) => () => void
}

/** Dispatched by commands right before a destructive change; the middleware stores the state. */
export const undoCheckpointed = createAction<UndoLabel>('undo/checkpointed')

export const createUndoHistory = (limit = UNDO_LIMIT): UndoHistory => {
  let entries: readonly UndoEntry[] = []
  let undoing = false
  const listeners = new Set<() => void>()
  const replaceEntries = (next: readonly UndoEntry[]) => {
    entries = next
    listeners.forEach((listener) => listener())
  }

  return {
    getEntries: () => entries,
    push: (entry) => {
      if (entries.at(-1)?.snapshot === entry.snapshot) {
        return
      }
      replaceEntries([...entries, entry].slice(-limit))
    },
    pop: () => {
      const last = entries.at(-1)
      if (last) {
        replaceEntries(entries.slice(0, -1))
      }
      return last
    },
    clear: () => {
      if (entries.length > 0) {
        replaceEntries([])
      }
    },
    runUndo: (run) => {
      undoing = true
      try {
        run()
      } finally {
        undoing = false
      }
    },
    observeChange: (before, after, adopt) => {
      const last = entries.at(-1)
      if (undoing || !last) {
        return
      }
      if (last.post === undefined && last.snapshot === before) {
        last.post = after
        return
      }
      if (adopt && last.post === before) {
        last.post = after
        return
      }
      replaceEntries([])
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

type StateWithTournament = { tournament: TournamentSnapshot }

export const createUndoMiddleware =
  (history: UndoHistory): Middleware<object, StateWithTournament> =>
  (api) =>
  (next) =>
  (action) => {
    if (undoCheckpointed.match(action)) {
      history.push({ label: action.payload, snapshot: api.getState().tournament })
      return action
    }
    const before = api.getState().tournament
    const result = next(action)
    const after = api.getState().tournament
    if (after !== before) {
      history.observeChange(before, after, predictedStartsUpdated.match(action))
    }
    return result
  }

/**
 * Restores the latest snapshot, but only while nothing else changed since its action. Through the normal hydrate path, so persistence and live sync
 * pick it up like any other change. Returns the undone entry.
 */
export const undoLastChange = (
  history: UndoHistory,
  dispatch: Dispatch<UnknownAction>,
  getCurrent: () => TournamentSnapshot,
) => {
  const entry = history.pop()
  if (!entry) {
    return undefined
  }
  if (getCurrent() !== (entry.post ?? entry.snapshot)) {
    history.clear()
    return undefined
  }
  history.runUndo(() => dispatch(snapshotHydrated(entry.snapshot)))
  return entry
}
