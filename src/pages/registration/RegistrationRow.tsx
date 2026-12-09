import styles from './RegistrationPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useRef } from 'react'
import { QrCode, Unlink } from 'lucide-react'
import type { DeviceStatus } from '../../domain/selfReport/devices'
import { t, tf } from '../../i18n'
import { MessageButton } from '../../shared/messaging/MessageButton'
import { formatDateTime } from './formatTime'
import type { RegistrationRowData } from './registrationRows'

type Props = {
  row: RegistrationRowData
  canShowCode: boolean
  /** The ids of the notices that say why no code can be shown. */
  explanationIds?: string
  onShowCode: (participantId: string) => void
  onRevoke: (participantId: string) => void
}

const describeStatus = (status: DeviceStatus) => {
  if (status.kind === 'registered') {
    const since = tf('registrationStatusRegistered', { time: formatDateTime(status.since) })
    return status.label ? `${since} · ${status.label}` : since
  }
  if (status.kind === 'revoked') {
    return tf('registrationStatusRevoked', { time: formatDateTime(status.since) })
  }
  return t('registrationStatusNone')
}

export function RegistrationRow({ row, canShowCode, explanationIds, onShowCode, onRevoke }: Props) {
  const { id, name, members, isWithdrawn, status } = row
  const showCodeRef = useRef<HTMLButtonElement>(null)

  const revoke = () => {
    // The revoke button disappears, so the focus moves on before it does.
    showCodeRef.current?.focus()
    onRevoke(id)
  }

  return (
    <li className={classNames(styles, 'registration-item')}>
      <div className={classNames(styles, 'registration-who')}>
        <b>{name}</b>
        {members && <small>{members}</small>}
        {isWithdrawn && <small>{t('registrationWithdrawn')}</small>}
        <span className={classNames(styles, `registration-state is-${status.kind}`)}>
          {describeStatus(status)}
        </span>
      </div>
      <div className={classNames(styles, 'registration-buttons')}>
        <button
          ref={showCodeRef}
          type="button"
          className={classNames(sharedStyles, 'button ghost')}
          aria-label={tf('registrationShowCodeFor', { name })}
          // Stays focusable while codes are unavailable, so revoking can always move focus here.
          aria-disabled={!canShowCode}
          aria-describedby={explanationIds}
          onClick={() => canShowCode && onShowCode(id)}
        >
          <QrCode size={16} aria-hidden="true" /> {t('registrationShowCode')}
        </button>
        {status.kind === 'registered' && (
          <MessageButton
            participantIds={[id]}
            recipientName={name}
            text={t('messageAction')}
            className={classNames(sharedStyles, 'button ghost')}
          />
        )}
        {status.kind === 'registered' && (
          <button
            type="button"
            className={classNames(sharedStyles, 'button ghost')}
            aria-label={tf('registrationRevokeFor', { name })}
            onClick={revoke}
          >
            <Unlink size={16} aria-hidden="true" /> {t('registrationRevoke')}
          </button>
        )}
      </div>
    </li>
  )
}
