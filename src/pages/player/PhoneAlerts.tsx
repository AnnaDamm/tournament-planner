import styles from './PlayerPage.module.css'
import { classNames } from '../../styles/classNames'
import { Alert } from './PhoneAlertItem'
import type { PhoneAlert } from './phoneAlerts'

type Props = {
  alerts: PhoneAlert[]
  onFocusLost: () => void
}

/** The banner on top of the phone page. Always rendered, so screen readers announce it. */
export function PhoneAlerts({ alerts, onFocusLost }: Props) {
  return (
    <output className={classNames(styles, 'phone-alerts')} aria-live="polite">
      {alerts.map((alert) => (
        <Alert key={alert.key} alert={alert} onGone={onFocusLost} />
      ))}
    </output>
  )
}
