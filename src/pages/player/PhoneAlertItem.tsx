import styles from './PlayerPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useRef } from 'react'
import { t, tf, type MessageKey } from '../../i18n'
import type { PhoneAlert, PhoneAlertKind } from './phoneAlerts'
import { useFocusFallback } from '../../shared/useFocusFallback'

const alertKeys: Record<PhoneAlertKind, MessageKey> = {
  confirm: 'phoneAlertConfirm',
  correction: 'phoneAlertCorrection',
  reminder: 'phoneAlertReminder',
  desk: 'phoneAlertDesk',
}

const showMatch = (matchId: string) => {
  const card = document.getElementById(`phone-match-${matchId}`)
  card?.scrollIntoView({ block: 'start' })
  card?.querySelector('h3')?.focus({ preventScroll: true })
}

export function Alert({ alert, onGone }: { alert: PhoneAlert; onGone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusFallback(ref, onGone)
  return (
    <div ref={ref} className={classNames(styles, `phone-alert is-${alert.kind}`)}>
      <p>{tf(alertKeys[alert.kind], { name: alert.opponent })}</p>
      <button
        type="button"
        className={classNames(sharedStyles, 'button primary')}
        aria-label={tf('phoneAlertShowFor', { name: alert.opponent })}
        onClick={() => showMatch(alert.matchId)}
      >
        {t('phoneAlertShow')}
      </button>
    </div>
  )
}
