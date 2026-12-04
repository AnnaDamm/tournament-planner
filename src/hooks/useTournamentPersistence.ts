import { useEffect, useRef } from 'react'
import {
  cancelPendingPersist,
  createNextRevision,
  flushPendingPersist,
  flushPendingPersistOnPageExit,
  isNewerRevision,
  persistTournamentState,
  persistTournamentStateSoon,
  subscribeToTournamentState,
  type StateRevision,
} from '../storage'
import { type AppStore } from '../store'
import { snapshotHydrated } from '../tournamentSlice'

type Props = {
  store: AppStore
  initialRevision: StateRevision
  writable: boolean
}

export function useTournamentPersistence({ store, initialRevision, writable }: Props) {
  const revisionRef = useRef(initialRevision)
  const applyingRemoteRef = useRef(false)

  useEffect(() => {
    let previousSnapshot = store.getState().tournament
    const unsubscribeStore = store.subscribe(() => {
      const nextSnapshot = store.getState().tournament
      if (nextSnapshot === previousSnapshot) {
        return
      }
      previousSnapshot = nextSnapshot
      if (!writable || applyingRemoteRef.current) {
        return
      }

      const revision = createNextRevision(revisionRef.current)
      revisionRef.current = revision
      // Debounced: only the latest snapshot of a burst of keystrokes is written.
      persistTournamentStateSoon(nextSnapshot, revision)
    })
    const unsubscribeExternal = subscribeToTournamentState(previousSnapshot.id, (incoming) => {
      if (!isNewerRevision(incoming.revision, revisionRef.current)) {
        return
      }
      revisionRef.current = incoming.revision
      // The newer revision of the other tab replaces our waiting write.
      cancelPendingPersist()
      applyingRemoteRef.current = true
      store.dispatch(snapshotHydrated(incoming.snapshot))
      applyingRemoteRef.current = false
      if (writable) {
        persistTournamentState(incoming.snapshot, incoming.revision, false)
      }
    })
    // Never lose a waiting write when the page is hidden or closed.
    const removePageExitFlush = flushPendingPersistOnPageExit()

    return () => {
      unsubscribeStore()
      unsubscribeExternal()
      removePageExitFlush()
      flushPendingPersist()
    }
  }, [initialRevision, store, writable])
}
