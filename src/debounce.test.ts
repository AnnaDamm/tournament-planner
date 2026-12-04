import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTrailingDebouncer } from './debounce'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createTrailingDebouncer', () => {
  it('runs once with the latest arguments after the pause', () => {
    const run = vi.fn()
    const debounced = createTrailingDebouncer(run, 400)
    debounced.schedule(1)
    vi.advanceTimersByTime(300)
    debounced.schedule(2)
    vi.advanceTimersByTime(300)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    expect(run).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledWith(2)
  })

  it('runs after the max wait even while calls keep arriving', () => {
    const run = vi.fn()
    const debounced = createTrailingDebouncer(run, 400, 1000)
    for (let elapsed = 0; elapsed < 900; elapsed += 100) {
      debounced.schedule(elapsed)
      vi.advanceTimersByTime(100)
    }
    expect(run).not.toHaveBeenCalled()
    debounced.schedule('last')
    vi.advanceTimersByTime(100)
    expect(run).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledWith('last')
    // The next burst starts a new max wait.
    debounced.schedule('next')
    vi.advanceTimersByTime(399)
    expect(run).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('flushes immediately and only once', () => {
    const run = vi.fn()
    const debounced = createTrailingDebouncer(run, 400)
    debounced.schedule('a')
    debounced.flush()
    debounced.flush()
    vi.advanceTimersByTime(1000)
    expect(run).toHaveBeenCalledTimes(1)
    expect(debounced.hasPending()).toBe(false)
  })

  it('cancels a waiting call', () => {
    const run = vi.fn()
    const debounced = createTrailingDebouncer(run, 400)
    debounced.schedule('a')
    debounced.cancel()
    vi.advanceTimersByTime(1000)
    expect(run).not.toHaveBeenCalled()
  })
})
