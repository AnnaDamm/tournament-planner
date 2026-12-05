import { useEffect } from 'react'

const TEXT_FIELD_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

const isUndoKey = (event: KeyboardEvent) => {
  const hasModifier = event.ctrlKey || event.metaKey
  return hasModifier && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z'
}

const isInTextField = (target: EventTarget | null) =>
  target instanceof Element && target.closest(TEXT_FIELD_SELECTOR) !== null

/** Ctrl+Z (Cmd+Z) undoes the last change, except in text fields where it undoes typing. */
export function useUndoShortcut(enabled: boolean, onUndo: () => void) {
  useEffect(() => {
    if (!enabled) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isUndoKey(event) || isInTextField(event.target)) {
        return
      }
      event.preventDefault()
      onUndo()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [enabled, onUndo])
}
