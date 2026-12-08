import { afterEach, describe, expect, it, vi } from 'vitest'
import { registrationStorageKey } from './playerSession'
import { waitForRetry } from './waitForRetry'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('waiting to try again', () => {
  it('ends early when another tab changes the registrations', async () => {
    const page = new EventTarget()
    vi.stubGlobal('window', page)
    vi.stubGlobal('document', new EventTarget())
    let isDone = false
    const waiting = waitForRetry(60_000, new AbortController().signal).then(() => (isDone = true))

    page.dispatchEvent(Object.assign(new Event('storage'), { key: 'something-else' }))
    await Promise.resolve()
    expect(isDone).toBe(false)

    page.dispatchEvent(Object.assign(new Event('storage'), { key: registrationStorageKey }))
    await waiting
    expect(isDone).toBe(true)
  })
})
