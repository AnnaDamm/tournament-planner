import { describe, expect, it } from 'vitest'
import { isOwnCancel } from './isOwnCancel'

describe('isOwnCancel', () => {
  it('accepts a cancel that was raised by the dialog itself', () => {
    const dialog = {}
    expect(isOwnCancel({ target: dialog, currentTarget: dialog })).toBe(true)
  })

  it('ignores a cancel that bubbled up from a nested dialog', () => {
    expect(isOwnCancel({ target: {}, currentTarget: {} })).toBe(false)
  })
})
