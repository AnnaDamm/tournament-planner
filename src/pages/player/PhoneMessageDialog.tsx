import styles from './PlayerPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Check } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { t, tf } from '../../i18n'
import type { PlayerMessageView } from '../../live/playerView'
import { lightDismissProps, useBackdropClickFallback } from '../../shared/lightDismiss'
import { formatClockTime } from '../registration/formatTime'

/** A tap that follows the previous one this fast was meant for the message before. */
const doubleTapMs = 500

type Props = {
  message: PlayerMessageView
  /** How many messages are unread, including this one. */
  count: number
  onRead: (messageId: string) => void
  onClose: () => void
  onFocusLost: () => void
}

/** One message at a time, oldest first, so a new one never replaces what is being read. */
export function PhoneMessageDialog({ message, count, onRead, onClose, onFocusLost }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const close = () => dialogRef.current?.close()
  useBackdropClickFallback(dialogRef, close)
  const shownIdRef = useRef(message.id)
  const shownAtRef = useRef(0)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) {
      return
    }
    const opener = document.activeElement
    dialog.showModal()
    // Not on a button: a key that was meant for the page must not mark the message as read.
    headingRef.current?.focus()
    return () => {
      dialog.close()
      // Opened by itself: there is nothing to return to, and moving the focus would scroll.
      if (!(opener instanceof HTMLElement) || opener === document.body) {
        return
      }
      if (opener.isConnected) {
        opener.focus()
        return
      }
      onFocusLost()
    }
    // Only for the opening and the end of the dialog.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The next message takes the place of the one just read: neither a key nor a second tap may
  // mark it as read unseen.
  useEffect(() => {
    if (shownIdRef.current === message.id) {
      return
    }
    shownIdRef.current = message.id
    shownAtRef.current = performance.now()
    headingRef.current?.focus()
  }, [message.id])

  const read = () => {
    if (performance.now() - shownAtRef.current >= doubleTapMs) {
      onRead(message.id)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={classNames(sharedStyles, styles, 'dialog phone-message')}
      aria-labelledby="phone-message-title"
      aria-describedby="phone-message-text"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        // A click on the backdrop closes without a cancel event in older browsers.
        if (dialogRef.current && !dialogRef.current.open) {
          onClose()
        }
      }}
      {...lightDismissProps}
    >
      <h2 id="phone-message-title" ref={headingRef} tabIndex={-1}>
        {t('phoneMessageTitle')}
      </h2>
      {count > 1 && <p>{tf('phoneMessageMore', { count: count - 1 })}</p>}
      <div aria-live="polite">
        <p id="phone-message-text" className={classNames(styles, 'phone-message-text')}>
          {message.text}
        </p>
        <p>
          <time dateTime={message.sentAt}>{formatClockTime(message.sentAt)}</time>
        </p>
      </div>
      <div className={classNames(styles, 'phone-message-actions')}>
        <button
          type="button"
          className={classNames(sharedStyles, 'button ghost')}
          onClick={onClose}
        >
          {t('phoneMessageLater')}
        </button>
        <button type="button" className={classNames(sharedStyles, 'button primary')} onClick={read}>
          <Check size={16} aria-hidden="true" /> {t('phoneMessageRead')}
        </button>
      </div>
    </dialog>
  )
}
