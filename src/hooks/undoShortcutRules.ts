const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

/** The parts of a keydown event the shortcut depends on; plain data so it is testable. */
export type UndoKeyEvent = {
  key: string
  code: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
}

export type ShortcutTarget = {
  tagName: string
  inputType?: string
  isContentEditable: boolean
}

const isLatinLetter = (key: string) => /^[a-z]$/i.test(key)

const isZKey = (event: UndoKeyEvent) => {
  if (event.key.toLowerCase() === 'z') {
    return true
  }
  // Layouts without a latin letter on the Z position report another key but the same code.
  return event.code === 'KeyZ' && !isLatinLetter(event.key)
}

export const isUndoShortcut = (event: UndoKeyEvent) => {
  const hasModifier = event.ctrlKey || event.metaKey
  return hasModifier && !event.shiftKey && !event.altKey && isZKey(event)
}

/** True where the browser's own undo of typed text has to keep working. */
export const isTextEntryTarget = (target: ShortcutTarget | null) => {
  if (!target) {
    return false
  }
  if (target.isContentEditable || target.tagName === 'TEXTAREA') {
    return true
  }
  return target.tagName === 'INPUT' && !NON_TEXT_INPUT_TYPES.has(target.inputType ?? 'text')
}
