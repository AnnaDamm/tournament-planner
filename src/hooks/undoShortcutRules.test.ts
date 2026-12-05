import { describe, expect, it } from 'vitest'
import { isTextEntryTarget, isUndoShortcut, type UndoKeyEvent } from './undoShortcutRules'

const keyEvent = (overrides: Partial<UndoKeyEvent> = {}): UndoKeyEvent => ({
  key: 'z',
  code: 'KeyZ',
  ctrlKey: true,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...overrides,
})

describe('isUndoShortcut', () => {
  it('accepts Ctrl+Z and Cmd+Z', () => {
    expect(isUndoShortcut(keyEvent())).toBe(true)
    expect(isUndoShortcut(keyEvent({ ctrlKey: false, metaKey: true, key: 'Z' }))).toBe(true)
  })

  it('rejects redo, other keys and a missing modifier', () => {
    expect(isUndoShortcut(keyEvent({ shiftKey: true }))).toBe(false)
    expect(isUndoShortcut(keyEvent({ altKey: true }))).toBe(false)
    expect(isUndoShortcut(keyEvent({ ctrlKey: false }))).toBe(false)
    expect(isUndoShortcut(keyEvent({ key: 'y', code: 'KeyY' }))).toBe(false)
  })

  it('falls back to the key code for layouts without a latin letter', () => {
    expect(isUndoShortcut(keyEvent({ key: 'я', code: 'KeyZ' }))).toBe(true)
    expect(isUndoShortcut(keyEvent({ key: 'y', code: 'KeyZ' }))).toBe(false)
  })
})

describe('isTextEntryTarget', () => {
  it('keeps native undo in text fields', () => {
    const textInput = { tagName: 'INPUT', inputType: 'text', isContentEditable: false }
    expect(isTextEntryTarget(textInput)).toBe(true)
    expect(isTextEntryTarget({ tagName: 'INPUT', isContentEditable: false })).toBe(true)
    expect(isTextEntryTarget({ tagName: 'TEXTAREA', isContentEditable: false })).toBe(true)
    expect(isTextEntryTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
  })

  it('handles the shortcut on checkboxes, buttons and the page', () => {
    expect(
      isTextEntryTarget({ tagName: 'INPUT', inputType: 'checkbox', isContentEditable: false }),
    ).toBe(false)
    expect(isTextEntryTarget({ tagName: 'BUTTON', isContentEditable: false })).toBe(false)
    expect(isTextEntryTarget(null)).toBe(false)
  })
})
