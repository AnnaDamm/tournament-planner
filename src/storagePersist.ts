import { createTrailingDebouncer } from './debounce'
import type { TournamentSnapshot } from './domain/types'
import {
  isNewerRevision,
  notifyLibraryChanged,
  readStoredState,
  writeEnvelope,
  type StateRevision,
} from './storageCore'
import { reportStorageFailure, reportStorageSuccess } from './storageStatus'

type UnsavedState = { snapshot: TournamentSnapshot; revision: StateRevision }

/** The newest write of the open tournament that failed; it is retried when space was freed. */
let unsaved: UnsavedState | null = null
/** A failed write was given up for a newer copy of another tab, so memory is ahead of storage. */
let isSuperseded = false

const tryWrite = (snapshot: TournamentSnapshot, revision: StateRevision, broadcast: boolean) => {
  try {
    return writeEnvelope({ storageVersion: 2, snapshot, revision }, broadcast, 'update')
  } catch {
    // Unavailable or blocked storage can throw anywhere; the state stays in memory.
    reportStorageFailure()
    return false
  }
}

/**
 * Stores the open tournament. Only this write clears the warning: another successful write
 * (rename, import) says nothing about whether the open tournament is saved.
 */
export const persistTournamentState = (
  snapshot: TournamentSnapshot,
  revision: StateRevision,
  broadcast = true,
) => {
  const stored = tryWrite(snapshot, revision, broadcast)
  if (stored) {
    unsaved = null
    isSuperseded = false
    reportStorageSuccess()
  } else {
    unsaved = { snapshot, revision }
  }
  return stored
}

/** True while the open tournament has changes that could not be stored. */
export const hasUnsavedState = () => unsaved !== null

/** False while changes of this tab are not in the storage, whether or not they will ever be. */
export const isOpenStateStored = () => !unsaved && !isSuperseded

/** Writes the remembered failed snapshot again, unless another tab stored a newer revision. */
const retryUnsavedState = () => {
  if (!unsaved) {
    return
  }
  const stored = readStoredState(unsaved.snapshot.id)
  if (stored && isNewerRevision(stored.revision, unsaved.revision)) {
    // The newer copy of the other tab is stored; overwriting it would lose that work.
    unsaved = null
    isSuperseded = true
    reportStorageSuccess()
    return
  }
  persistTournamentState(unsaved.snapshot, unsaved.revision)
}

/** After a successful library write (e.g. a delete freed space) the unsaved state is retried. */
export const settleStorageStatusAfterLibraryWrite = () => {
  if (unsaved) {
    retryUnsavedState()
    return
  }
  reportStorageSuccess()
}

/** A deleted tournament cannot be saved any more, so its failed write is dropped. */
export const forgetUnsavedState = (tournamentId: string) => {
  if (unsaved?.snapshot.id === tournamentId) {
    unsaved = null
  }
}

/** Typing scores changes the state on every keystroke; the full write waits for a pause. */
export const persistDelayMs = 400
/** A long typing burst is still written at least this often, so other tabs cannot supersede it. */
export const persistMaxWaitMs = 1000

const pendingPersist = createTrailingDebouncer(
  (snapshot: TournamentSnapshot, revision: StateRevision) => {
    persistTournamentState(snapshot, revision)
    // The library list (open tournaments page) shows the stored name, so it re-reads it.
    notifyLibraryChanged()
  },
  persistDelayMs,
  persistMaxWaitMs,
)

/** Stores the snapshot after a short pause; a newer call replaces the waiting one. */
export const persistTournamentStateSoon = (snapshot: TournamentSnapshot, revision: StateRevision) =>
  pendingPersist.schedule(snapshot, revision)

/**
 * Writes a waiting snapshot now. Everything that reads storage (and page exit) calls this first.
 * Without a waiting snapshot, a remembered failed one is retried instead.
 */
export const flushPendingPersist = () => {
  if (pendingPersist.hasPending()) {
    pendingPersist.flush()
    return
  }
  retryUnsavedState()
}

/** Flushes a waiting write when the page is hidden or closed; returns the cleanup function. */
export const flushPendingPersistOnPageExit = () => {
  const flushWhenHidden = () => {
    if (document.visibilityState === 'hidden') {
      flushPendingPersist()
    }
  }
  window.addEventListener('pagehide', flushPendingPersist)
  document.addEventListener('visibilitychange', flushWhenHidden)
  return () => {
    window.removeEventListener('pagehide', flushPendingPersist)
    document.removeEventListener('visibilitychange', flushWhenHidden)
  }
}

/** Drops a waiting snapshot, e.g. when a newer revision arrived from another tab. */
export const cancelPendingPersist = () => pendingPersist.cancel()
