import { describe, expect, it } from 'vitest'
import { isSettingsPath, wentBackInHistory } from './leaveSettings'

describe('isSettingsPath', () => {
  it('knows the settings of the open and of a stored tournament', () => {
    expect(isSettingsPath('/settings')).toBe(true)
    expect(isSettingsPath('/tournaments/abc/settings')).toBe(true)
  })

  it('does not take other pages for settings', () => {
    expect(isSettingsPath('/tournaments')).toBe(false)
    expect(isSettingsPath('/tournaments/abc')).toBe(false)
    expect(isSettingsPath('/docs/settings')).toBe(false)
  })
})

describe('wentBackInHistory', () => {
  it('is true only when the history position moved before the opening one', () => {
    expect(wentBackInHistory(3, 2)).toBe(true)
    expect(wentBackInHistory(3, 3)).toBe(false)
    expect(wentBackInHistory(3, 4)).toBe(false)
  })

  it('is false when a position is unknown', () => {
    expect(wentBackInHistory(null, 2)).toBe(false)
    expect(wentBackInHistory(3, null)).toBe(false)
  })
})
