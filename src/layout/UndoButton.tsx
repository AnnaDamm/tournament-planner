import { Undo2 } from 'lucide-react'
import { t } from '../i18n'
import { useUndoHistory } from '../hooks/useUndoHistory'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import styles from './AppLayout.module.css'

/** Header button that undoes the latest destructive change of the open tournament. */
export function UndoButton() {
  const { entries, undo } = useUndoHistory()
  return (
    <button
      className={classNames(sharedStyles, styles, 'icon-btn')}
      type="button"
      aria-label={t('undoActionTitle')}
      title={t('undoActionTitle')}
      disabled={entries.length === 0}
      onClick={undo}
    >
      <Undo2 size={18} aria-hidden="true" />
    </button>
  )
}
