/**
 * Trailing debouncer whose pending call can be flushed (run now) or cancelled. With maxWaitMs a
 * burst of calls cannot postpone the run for longer than that after the first pending call.
 */
export const createTrailingDebouncer = <Args extends unknown[]>(
  run: (...args: Args) => void,
  delayMs: number,
  maxWaitMs = Infinity,
) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  let maxTimer: ReturnType<typeof setTimeout> | undefined
  let pending: Args | null = null

  const clearTimers = () => {
    if (timer !== undefined) {
      clearTimeout(timer)
    }
    if (maxTimer !== undefined) {
      clearTimeout(maxTimer)
    }
    timer = undefined
    maxTimer = undefined
  }
  const flush = () => {
    clearTimers()
    if (!pending) {
      return
    }
    const args = pending
    pending = null
    run(...args)
  }
  const schedule = (...args: Args) => {
    const isFirstPending = pending === null
    pending = args
    if (timer !== undefined) {
      clearTimeout(timer)
    }
    timer = setTimeout(flush, delayMs)
    if (isFirstPending && Number.isFinite(maxWaitMs)) {
      maxTimer = setTimeout(flush, maxWaitMs)
    }
  }
  const cancel = () => {
    clearTimers()
    pending = null
  }
  return { schedule, flush, cancel, hasPending: () => pending !== null }
}
