import { createTrailingDebouncer } from './debounce'
import type { TournamentSnapshot } from './domain/types'
import { notifyLibraryChanged, writeEnvelope, type StateRevision } from './storageCore'
import { reportStorageFailure } from './storageStatus'

export const persistTournamentState = (
  snapshot: TournamentSnapshot,
  revision: StateRevision,
  broadcast = true,
) => {
  try {
    return writeEnvelope({ storageVersion: 2, snapshot, revision }, broadcast, 'update')
  } catch {
    // Unavailable or blocked storage can throw anywhere; the state stays in memory.
    reportStorageFailure()
    return false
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

/** Writes a waiting snapshot now. Everything that reads storage (and page exit) calls this first. */
export const flushPendingPersist = () => pendingPersist.flush()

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
