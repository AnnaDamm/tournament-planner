import { Mail } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { tf } from '../../i18n'
import { useAppSelector } from '../../storeHooks'
import { useMessaging, type MessageRequest } from './MessagingContext'

type Props = MessageRequest & {
  /** Who the message is for, so that screen readers can tell the buttons apart. */
  recipientName: string
  /** A visible text next to the icon; without it the button is icon only. */
  text?: string
} & Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'tabIndex' | 'inert'>

/** Opens the message dialog; renders nothing while messages cannot reach any phone. */
export function MessageButton(props: Props) {
  const { participantIds, court, recipientName, text, className, tabIndex, inert } = props
  const messaging = useMessaging()
  const isEnabled = useAppSelector((state) => state.tournament.selfReportingEnabled === true)
  if (!messaging || !isEnabled || participantIds.length === 0) {
    return null
  }
  const label = tf('messageSendTo', { name: recipientName })
  return (
    <button
      type="button"
      className={className}
      tabIndex={tabIndex}
      inert={inert}
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      onClick={() => messaging.open({ participantIds, court })}
    >
      <Mail size={16} aria-hidden="true" />
      {text && ` ${text}`}
    </button>
  )
}
