import { describe, expect, it } from 'vitest'
import { isSettingsPath } from './leaveSettings'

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
