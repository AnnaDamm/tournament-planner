export const inboxLockName = 'tourny-inbox'

export type InboxOwnershipOptions = {
  locks: Pick<LockManager, 'request'>
  /** Ends the participation of this tab. */
  signal: AbortSignal
  /** Reads the inbox until its signal aborts. */
  read: (signal: AbortSignal) => Promise<void>
}

/**
 * Lets exactly one tab read the inbox: the one the organiser used last. A tab in the background
 * must not write, because that would replace what is being typed in the tab in use.
 */
export const createInboxOwnership = ({ locks, signal, read }: InboxOwnershipOptions) => {
  let queued: AbortController | undefined
  let isOwner = false

  const claim = async (options: LockOptions) => {
    const lost = new AbortController()
    try {
      await locks.request(inboxLockName, options, () => {
        isOwner = true
        return read(AbortSignal.any([signal, lost.signal]))
      })
    } catch {
      // A cancelled wait; otherwise another tab took the inbox over.
      if (options.signal?.aborted) {
        return
      }
      isOwner = false
      lost.abort()
      if (!signal.aborted) {
        waitForTurn()
      }
    }
  }

  /** Takes over once no other tab holds the inbox. */
  const waitForTurn = () => {
    queued = new AbortController()
    void claim({ signal: queued.signal })
  }

  /** Takes the inbox from whichever tab has it, because the organiser now uses this one. */
  const takeOver = () => {
    if (isOwner || signal.aborted) {
      return
    }
    queued?.abort()
    isOwner = true
    void claim({ steal: true })
  }

  signal.addEventListener('abort', () => queued?.abort())
  return { waitForTurn, takeOver }
}
