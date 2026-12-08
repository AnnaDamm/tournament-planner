import styles from './PlayerMessageDialog.module.css'
import { classNames } from '../../styles/classNames'
import { getDeliveryStatus, type DeliveryStatus } from '../../domain/selfReport/messages'
import type { PlayerMessage, SelfReportState } from '../../domain/types'
import { t, tf, type MessageKey } from '../../i18n'
import { formatClockTime } from '../../pages/registration/formatTime'
import type { Recipient } from './recipients'

type Props = {
  recipients: Recipient[]
  section: SelfReportState | undefined
  onlineDeviceIds: ReadonlySet<string> | null
}

const statusKeys: Record<DeliveryStatus, MessageKey> = {
  read: 'messageStatusRead',
  delivered: 'messageStatusDelivered',
  waiting: 'messageStatusWaiting',
  offline: 'messageStatusOffline',
  unregistered: 'messageStatusUnregistered',
}

const describeStatus = (status: DeliveryStatus, message: PlayerMessage) => {
  const time = status === 'read' ? message.readAt : message.deliveredAt
  return tf(statusKeys[status], { time: time ? formatClockTime(time) : '' })
}

/** The messages sent to these participants, newest first, with how far each one got. */
export function MessageHistory({ recipients, section, onlineDeviceIds }: Props) {
  const names = new Map(recipients.map((recipient) => [recipient.id, recipient.name]))
  const sent = (section?.messages ?? []).filter((message) => names.has(message.to)).toReversed()

  return (
    <section className={classNames(styles, 'message-history')}>
      <h3>{t('messageHistory')}</h3>
      {sent.length === 0 && <p>{t('messageHistoryEmpty')}</p>}
      <ol aria-live="polite" aria-relevant="additions text">
        {sent.map((message) => (
          <li key={message.id}>
            <small>
              {names.get(message.to)} ·{' '}
              <time dateTime={message.sentAt}>{formatClockTime(message.sentAt)}</time>
            </small>
            <p>{message.text}</p>
            <strong>
              {describeStatus(getDeliveryStatus(section, message, onlineDeviceIds), message)}
            </strong>
          </li>
        ))}
      </ol>
    </section>
  )
}
