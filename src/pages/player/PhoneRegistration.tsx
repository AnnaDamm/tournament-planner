import styles from './PlayerPage.module.css'
import { classNames } from '../../styles/classNames'
import { t } from '../../i18n'
import type { PlayerRegistration } from '../../live/playerSession'

/** Who this phone is registered as, and for which tournament. */
export function PhoneRegistration({ registration }: { registration: PlayerRegistration }) {
  return (
    <dl className={classNames(styles, 'phone-facts')}>
      <dt>{t('phoneRegisteredAs')}</dt>
      <dd className={classNames(styles, 'phone-name')}>{registration.participantName}</dd>
      <dt>{t('phoneTournament')}</dt>
      <dd>{registration.tournamentName}</dd>
    </dl>
  )
}
