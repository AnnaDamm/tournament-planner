import { useEffect, useState } from 'react'
import { t } from '../i18n'
import { useUndoHistory } from '../hooks/useUndoHistory'
import { useUndoShortcut } from '../hooks/useUndoShortcut'
import sharedStyles from '../styles/shared.module.css'
import { classNames } from '../styles/classNames'
import type { UndoEntry } from '../undoHistory'
import { getUndoMessage } from './undoMessage'
import styles from './UndoToast.module.css'

const TOAST_DURATION_MS = 10_000

/**
 * Polite live region that announces a destructive change with an Undo button. The toast hides
 * after a while (not while its button is hovered or focused); the header button and Ctrl+Z stay available.
 */
export function UndoToast() {
  const { entries, undo } = useUndoHistory()
  const [shown, setShown] = useState<UndoEntry | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [previousEntries, setPreviousEntries] = useState(entries)
  const [paused, setPaused] = useState(false)

  if (previousEntries !== entries) {
    setPreviousEntries(entries)
    const latest = entries.at(-1)
    // A new entry is a new destructive action; a shorter stack is an undo.
    if (latest && !previousEntries.includes(latest)) {
      setShown(latest)
      setAnnouncement('')
    } else {
      setShown(null)
    }
  }

  useEffect(() => {
    if (!shown || paused) {
      return
    }
    const timer = window.setTimeout(() => setShown(null), TOAST_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [paused, shown])

  const handleUndo = () => {
    if (undo()) {
      setAnnouncement(t('undoDone'))
    }
    setPaused(false)
  }
  useUndoShortcut(entries.length > 0, handleUndo)

  return (
    <output className={classNames(styles, 'undo-toast-region')} aria-live="polite">
      {shown && (
        <div className={classNames(styles, 'undo-toast')}>
          <span>{getUndoMessage(shown.label)}</span>
          <button
            className={classNames(sharedStyles, styles, 'button ghost undo-toast-button')}
            type="button"
            onClick={handleUndo}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            {t('undoAction')}
          </button>
        </div>
      )}
      <span className={classNames(sharedStyles, styles, 'sr-only')}>{announcement}</span>
    </output>
  )
}
