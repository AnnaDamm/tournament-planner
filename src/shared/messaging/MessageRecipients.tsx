import styles from './PlayerMessageDialog.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import { describeConnection, type Recipient } from './recipients'

type Props = {
  recipients: Recipient[]
  chosenIds: string[]
  onlineDeviceIds: ReadonlySet<string> | null
  onToggle: (participantId: string) => void
}

export function MessageRecipients({ recipients, chosenIds, onlineDeviceIds, onToggle }: Props) {
  return (
    <fieldset className={classNames(styles, 'message-recipients')}>
      <legend>{t('messageRecipients')}</legend>
      {recipients.map((recipient) => (
        <label key={recipient.id}>
          <input
            type="checkbox"
            checked={chosenIds.includes(recipient.id)}
            disabled={!recipient.deviceId}
            onChange={() => onToggle(recipient.id)}
          />
          <span>
            {recipient.name}
            <small>{describeConnection(recipient, onlineDeviceIds)}</small>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
