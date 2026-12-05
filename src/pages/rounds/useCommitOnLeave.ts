import { useEffect } from 'react'
import { registerPendingCommit } from '../../pendingCommits'
import { flushPendingPersist } from '../../storage'

type Debouncer = { flush: () => void }

/**
 * Runs a waiting score commit at once when the page is left or hidden, and before an undo, so
 * the commit cannot land in a restored state.
 */
export function useCommitOnLeave(commitDebouncer: Debouncer) {
  useEffect(() => {
    // The commit has to reach the store before the persistence writes it.
    const commitAndPersist = () => {
      commitDebouncer.flush()
      flushPendingPersist()
    }
    const commitWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        commitAndPersist()
      }
    }
    const unregisterPendingCommit = registerPendingCommit(commitDebouncer.flush)
    window.addEventListener('pagehide', commitAndPersist)
    document.addEventListener('visibilitychange', commitWhenHidden)
    return () => {
      unregisterPendingCommit()
      window.removeEventListener('pagehide', commitAndPersist)
      document.removeEventListener('visibilitychange', commitWhenHidden)
      commitAndPersist()
    }
  }, [commitDebouncer])
}
