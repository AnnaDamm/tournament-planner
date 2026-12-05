import { describe, expect, it, vi } from 'vitest'
import { flushPendingCommits, registerPendingCommit } from './pendingCommits'

describe('pending commits', () => {
  it('flushes registered commits until they unregister', () => {
    const flush = vi.fn()
    const unregister = registerPendingCommit(flush)
    flushPendingCommits()
    expect(flush).toHaveBeenCalledTimes(1)
    unregister()
    flushPendingCommits()
    expect(flush).toHaveBeenCalledTimes(1)
  })
})
