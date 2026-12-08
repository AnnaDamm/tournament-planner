import styles from './Notices.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { t, tf } from '../../i18n'
import { useFocusFallback } from '../../shared/useFocusFallback'
import type { DescribedNotice } from './noticeTexts'

const TOAST_DURATION_MS = 10_000

type ToastProps = {
  notice: DescribedNotice
  /** Stays until the organiser closes it or the cause is handled. */
  isSticky: boolean
  onOpen: (matchId: string) => void
  onClose: (id: string) => void
  /** The popup disappeared while it had the focus. */
  onFocusLost: () => void
}

export function Toast({ notice, isSticky, onOpen, onClose, onFocusLost }: ToastProps) {
  // Apart, so that the pointer leaving a focused popup (or the reverse) does not restart the time.
  const [isHovered, setIsHovered] = useState(false)
  const [hasFocus, setHasFocus] = useState(false)
  const isPaused = isHovered || hasFocus
  const toastRef = useRef<HTMLDivElement>(null)
  useFocusFallback(toastRef, onFocusLost)

  useEffect(() => {
    if (isSticky || isPaused) {
      return
    }
    const timer = window.setTimeout(() => onClose(notice.id), TOAST_DURATION_MS)
    return () => window.clearTimeout(timer)
    // A new function on every render must not restart the time.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [isSticky, isPaused, notice.id])

  const closeLabel = tf('noticeHide', { notice: notice.text })
  return (
    <div
      ref={toastRef}
      className={classNames(styles, `notice-toast notice-${notice.kind}`)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setHasFocus(true)}
      onBlur={() => setHasFocus(false)}
    >
      <p>{notice.text}</p>
      <button
        type="button"
        className={classNames(sharedStyles, 'button ghost')}
        aria-label={tf('noticeOpenMatchFor', { match: notice.match })}
        onClick={() => onOpen(notice.matchId)}
      >
        {t('noticeOpenMatch')}
      </button>
      <button
        type="button"
        className={classNames(sharedStyles, 'icon-btn')}
        aria-label={closeLabel}
        title={closeLabel}
        onClick={() => onClose(notice.id)}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  )
}
