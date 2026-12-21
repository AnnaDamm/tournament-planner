import { useEffect } from 'react'
import { isTextEntryTarget, isUndoShortcut, type ShortcutTarget } from './undoShortcutRules'

const describeTarget = (target: EventTarget | null): ShortcutTarget | null => {
  if (!(target instanceof HTMLElement)) {
    return null
  }
  const inputType = target instanceof HTMLInputElement ? target.type : undefined
  return { tagName: target.tagName, inputType, isContentEditable: target.isContentEditable }
}

/**
 * Ctrl+Z (Cmd+Z) undoes the last change. Text fields keep the native undo of their typing; outside
 * them the browser's native undo is always blocked, because it would silently revert the text
 * of a score input that was already committed. Open dialogs keep the key for themselves, and so do pages that switch the shortcut off.
 */
export function useUndoShortcut(onUndo: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isUndoShortcut(event)) {
        return
      }
      if (isTextEntryTarget(describeTarget(event.target))) {
        return
      }
      if (document.querySelector('dialog[open]')) {
        return
      }
      event.preventDefault()
      onUndo()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onUndo, enabled])
}
