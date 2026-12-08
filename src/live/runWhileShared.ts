export type SharedTournament = {
  /** The tournament this tab has open. */
  tournamentId: string
  /** The one the organiser shares, which every tab should have open; undefined when unknown. */
  getSharedId: () => string | undefined
  subscribe: (listener: (sharedId: string) => void) => () => void
}

/**
 * Runs the task only while this tab has the shared tournament open: a tab that is left behind
 * could not process the events of the phones, but would keep the others from doing it. Returns the
 * cleanup function.
 */
export const runWhileShared = (
  { tournamentId, getSharedId, subscribe }: SharedTournament,
  task: (signal: AbortSignal) => void,
) => {
  let running: AbortController | undefined
  const stop = () => {
    running?.abort()
    running = undefined
  }
  const update = (sharedId: string | undefined) => {
    if (sharedId !== undefined && sharedId !== tournamentId) {
      stop()
      return
    }
    if (!running) {
      running = new AbortController()
      task(running.signal)
    }
  }
  const unsubscribe = subscribe(update)
  update(getSharedId())
  return () => {
    unsubscribe()
    stop()
  }
}
