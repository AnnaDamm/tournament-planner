import { Undo2 } from 'lucide-react'
import { tf } from '../i18n'
import { useUndoHistory } from '../hooks/useUndoHistory'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import styles from './AppLayout.module.css'
import { getUndoShortcutLabel } from './undoShortcutLabel'
import { UNDO_BUTTON_ID } from './undoMessage'

/**
 * Header button that undoes the latest destructive change of the open tournament. It stays
 * focusable when there is nothing to undo (aria-disabled), so the focus is not lost after the
 * last undo. On the settings pages it is disabled, so that a change of the tournament cannot be
 * undone unseen while its settings are being edited.
 */
export function UndoButton({ disabled = false }: { disabled?: boolean }) {
  const { entries, undo } = useUndoHistory()
  const label = tf('undoActionTitle', { shortcut: getUndoShortcutLabel() })
  const handleClick = () => {
    if (!disabled && entries.length > 0) {
      undo()
    }
  }
  return (
    <button
      id={UNDO_BUTTON_ID}
      className={classNames(sharedStyles, styles, 'icon-btn undo-button')}
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={disabled || entries.length === 0}
      onClick={handleClick}
    >
      <Undo2 size={18} aria-hidden="true" />
    </button>
  )
}
