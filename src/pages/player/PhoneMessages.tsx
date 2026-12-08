import styles from './PlayerPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Mail } from 'lucide-react'
import { useState } from 'react'
import { t, tf } from '../../i18n'
import type { PlayerMessageView } from '../../live/playerView'
import { PhoneMessageDialog } from './PhoneMessageDialog'

type Props = {
  /** The unread messages, oldest first. */
  messages: PlayerMessageView[]
  onRead: (messageId: string) => void
  onFocusLost: () => void
}

/** A modal dialog would take the keyboard away in the middle of an entry. */
const isTyping = () => document.activeElement?.matches('input, select, textarea') === true

/**
 * Opens the dialog for a new message, unless the player is entering something: then the notice on
 * top of the page waits until it is tapped.
 */
export function PhoneMessages({ messages, onRead, onFocusLost }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [seenIds, setSeenIds] = useState<string[]>([])
  const newIds = messages.map((message) => message.id).filter((id) => !seenIds.includes(id))

  if (newIds.length > 0) {
    setSeenIds([...seenIds, ...newIds])
    if (!isTyping()) {
      setIsOpen(true)
    }
  }

  const [message] = messages
  // Otherwise a later message would open the dialog even while the player is typing.
  if (isOpen && !message) {
    setIsOpen(false)
  }

  return (
    <>
      {/* Always rendered, so screen readers announce a new message. */}
      <output className={classNames(styles, 'phone-alerts')} aria-live="polite">
        {message && (
          <div className={classNames(styles, 'phone-alert')}>
            <p>{tf('phoneMessageNotice', { count: messages.length })}</p>
            <button
              type="button"
              className={classNames(sharedStyles, 'button primary')}
              aria-haspopup="dialog"
              onClick={() => setIsOpen(true)}
            >
              <Mail size={16} aria-hidden="true" /> {t('phoneMessageShow')}
            </button>
          </div>
        )}
      </output>
      {isOpen && message && (
        <PhoneMessageDialog
          message={message}
          count={messages.length}
          onRead={onRead}
          onClose={() => setIsOpen(false)}
          onFocusLost={onFocusLost}
        />
      )}
    </>
  )
}
