export const overdueCheckIntervalMs = 10_000

// Browsers slow timers of hidden tabs down to one a minute; a longer gap means the computer slept.
const sleepGapMs = 90_000

/**
 * Calls `check` regularly until the signal aborts. Never at once, neither at the start nor after a
 * sleep: the inbox first gets time to deliver answers that arrived in the meantime, so nobody who
 * has answered is called overdue.
 */
export const watchOverdueReports = (check: () => void, signal: AbortSignal) => {
  if (signal.aborted) {
    return
  }
  let lastTick = Date.now()
  const tick = () => {
    const now = Date.now()
    const hasSlept = now - lastTick > sleepGapMs
    lastTick = now
    if (!hasSlept) {
      check()
    }
  }
  const timer = setInterval(tick, overdueCheckIntervalMs)
  signal.addEventListener('abort', () => clearInterval(timer), { once: true })
}
