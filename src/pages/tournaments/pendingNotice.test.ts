import { describe, expect, it } from 'vitest'
import { rememberNoticeForRemount, takeRememberedNotice } from './pendingNotice'

describe('the notice that survives a remount', () => {
  it('is empty before anything was remembered', () => {
    expect(takeRememberedNotice()).toBeNull()
  })

  it('is handed out once', () => {
    rememberNoticeForRemount('„Tourny“ angelegt.')

    expect(takeRememberedNotice()).toBe('„Tourny“ angelegt.')
    expect(takeRememberedNotice()).toBeNull()
  })

  it('keeps only the latest notice', () => {
    rememberNoticeForRemount('first')
    rememberNoticeForRemount('second')

    expect(takeRememberedNotice()).toBe('second')
  })
})
