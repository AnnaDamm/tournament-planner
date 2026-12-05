import { createAction, type Dispatch, type Middleware, type UnknownAction } from '@reduxjs/toolkit'
import type { TournamentSnapshot } from './tournamentTypes'
import { snapshotHydrated } from './tournamentSlice'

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

/** The snapshot from before a destructive action. Snapshots are immutable and structurally shared. */
export type UndoEntry = {
  label: UndoLabel
  snapshot: TournamentSnapshot
}

export type UndoHistory = {
  /** The same array until the history changes, so it works with useSyncExternalStore. */
  getEntries: () => readonly UndoEntry[]
  push: (entry: UndoEntry) => void
  pop: () => UndoEntry | undefined
  subscribe: (listener: () => void) => () => void
}

/** Dispatched by commands right before a destructive change; the middleware stores the state. */
export const undoCheckpointed = createAction<UndoLabel>('undo/checkpointed')

export const createUndoHistory = (limit = UNDO_LIMIT): UndoHistory => {
  let entries: readonly UndoEntry[] = []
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
    return next(action)
  }

/**
 * Restores the latest snapshot through the normal hydrate path, so persistence and live sync
 * pick it up like any other change. Returns the undone entry.
 */
export const undoLastChange = (history: UndoHistory, dispatch: Dispatch<UnknownAction>) => {
  const entry = history.pop()
  if (entry) {
    dispatch(snapshotHydrated(entry.snapshot))
  }
  return entry
}
