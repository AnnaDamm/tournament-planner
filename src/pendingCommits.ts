const flushers = new Set<() => void>()

/**
 * Inputs that commit their text after a short pause register how to commit it at once, so an
 * undo never restores a state that such a late commit would then mix with new data.
 */
export const registerPendingCommit = (flush: () => void) => {
  flushers.add(flush)
  return () => {
    flushers.delete(flush)
  }
}

export const flushPendingCommits = () => {
  flushers.forEach((flush) => flush())
}
