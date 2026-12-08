import { describe, expect, it, vi } from 'vitest'
import { stubLocalStorage } from '../test/localStorageStub'
import { createNoticeMemory } from './noticeMemory'
import { announceOnce, canUseSystemNotifications } from './systemNotifications'

const createMemory = () => createNoticeMemory(() => localStorage)

describe('notice memory', () => {
  it('remembers read and hidden notices over a reload', () => {
    stubLocalStorage()
    createMemory().add('read', ['t1/a'])

    const reloaded = createMemory()

    expect(reloaded.getSnapshot().read.has('t1/a')).toBe(true)
    expect(reloaded.getSnapshot().hidden.has('t1/a')).toBe(false)
  })

  it('counts what a tournament brings along as read only the first time', () => {
    stubLocalStorage()
    createMemory().startTournament('t1', ['t1/old'])

    const reloaded = createMemory()
    reloaded.startTournament('t1', ['t1/unread'])

    expect(reloaded.has('read', 't1/old')).toBe(true)
    expect(reloaded.has('read', 't1/unread')).toBe(false)
  })
})

describe('system notifications', () => {
  const organiser = {
    Notification: {},
    isSecureContext: true,
    location: { hostname: 'localhost' },
  }

  it('need the API, a secure context and the tournament computer itself', () => {
    expect(canUseSystemNotifications(organiser)).toBe(true)
    expect(canUseSystemNotifications({ ...organiser, Notification: undefined })).toBe(false)
    expect(canUseSystemNotifications({ ...organiser, isSecureContext: false })).toBe(false)
    expect(
      canUseSystemNotifications({ ...organiser, location: { hostname: '192.168.1.20' } }),
    ).toBe(false)
  })

  it('are shown once, however many tabs see the same notice', async () => {
    stubLocalStorage()
    const show = vi.fn()
    const announce = () =>
      announceOnce({
        ids: ['t1/a'],
        memory: createMemory(),
        locks: undefined,
        isAttended: () => false,
        show,
      })

    await announce()
    await announce()

    expect(show).toHaveBeenCalledExactlyOnceWith('t1/a')
  })

  it('stay away while the organiser looks at the page, also in the other tabs', async () => {
    stubLocalStorage()
    const show = vi.fn()
    const memory = createMemory()
    const shared = { ids: ['t1/a'], memory, locks: undefined, show }

    await announceOnce({ ...shared, isAttended: () => true })
    await announceOnce({ ...shared, isAttended: () => false })

    expect(show).not.toHaveBeenCalled()
  })
})
