import { describe, expect, it } from 'vitest'
import { isImeComposing } from './ime'

const keyEvent = (nativeEvent: Partial<KeyboardEvent>) => ({
  nativeEvent: nativeEvent as KeyboardEvent,
})

describe('isImeComposing', () => {
  it('is true while the input method composes text', () => {
    expect(isImeComposing(keyEvent({ isComposing: true, keyCode: 13 }))).toBe(true)
  })

  it('is true for the Enter that ends a composition in Safari (keyCode 229)', () => {
    expect(isImeComposing(keyEvent({ isComposing: false, keyCode: 229 }))).toBe(true)
  })

  it('is false for a plain Enter', () => {
    expect(isImeComposing(keyEvent({ isComposing: false, keyCode: 13 }))).toBe(false)
  })
})
