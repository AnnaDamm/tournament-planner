import { describe, expect, it, vi } from 'vitest'
import { returnFocusTo, type FocusTarget } from './returnFocus'

const makeTarget = (id: string, isConnected: boolean): FocusTarget => ({
  id,
  isConnected,
  focus: vi.fn(),
})

describe('returnFocusTo', () => {
  it('focuses the opener while it is still in the page', () => {
    const opener = makeTarget('', true)

    returnFocusTo(opener)

    expect(opener.focus).toHaveBeenCalledOnce()
  })

  it('focuses the new element with the same id when the opener was replaced', () => {
    const opener = makeTarget('open-settings', false)
    const replacement = makeTarget('open-settings', true)

    returnFocusTo(opener, (id) => (id === 'open-settings' ? replacement : null))

    expect(opener.focus).not.toHaveBeenCalled()
    expect(replacement.focus).toHaveBeenCalledOnce()
  })

  it('does nothing without an opener or when nothing is left to focus', () => {
    const lost = makeTarget('', false)

    expect(() => returnFocusTo(null)).not.toThrow()
    returnFocusTo(lost, () => null)

    expect(lost.focus).not.toHaveBeenCalled()
  })
})
