/** Trailing debouncer whose pending call can be flushed (run now) or cancelled. */
export const createTrailingDebouncer = <Args extends unknown[]>(
  run: (...args: Args) => void,
  delayMs: number,
) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: Args | null = null

  const flush = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    if (!pending) return
    const args = pending
    pending = null
    run(...args)
  }
  const schedule = (...args: Args) => {
    pending = args
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(flush, delayMs)
  }
  const cancel = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    pending = null
  }
  return { schedule, flush, cancel, hasPending: () => pending !== null }
}
