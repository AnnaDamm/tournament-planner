import styles from './RegistrationPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useId } from 'react'
import {
  getSignupClosedReason,
  isSignupApprovalOn,
  type SignupRefusal,
} from '../../domain/selfSignup'
import type { TournamentSnapshot } from '../../domain/types'
import { t, type MessageKey } from '../../i18n'
import { PairingLink } from './PairingLink'
import { getSignupLink } from './registrationRows'
import { SignupCode } from './SignupCode'

const closedMessages: Record<string, MessageKey> = {
  disabled: 'signupDisabled',
  started: 'signupStarted',
  closed: 'signupClosed',
}

type Props = {
  snapshot: TournamentSnapshot
  viewerUrl: string
  onEnable: () => void
}

/**
 * The one QR code for the whole tournament, apart from the codes of single players below it. It
 * only shows while signing up is possible, and otherwise says why not.
 */
export function SignupPanel({ snapshot, viewerUrl, onEnable }: Props) {
  const headingId = useId()
  const closedReason: SignupRefusal | null = getSignupClosedReason(snapshot)
  const link = getSignupLink(viewerUrl, snapshot.id)
  const hasStarted = snapshot.rounds.some((round) => round.startedAt)
  return (
    <section className={classNames(styles, 'signup-panel')} aria-labelledby={headingId}>
      <h2 id={headingId}>{t('signupPanelTitle')}</h2>
      <p>{t('signupPanelHelp')}</p>
      {closedReason ? (
        <div className={classNames(styles, 'registration-notice')}>
          <p>{t(closedMessages[closedReason])}</p>
          {closedReason === 'disabled' && (
            <button
              type="button"
              className={classNames(sharedStyles, 'button primary')}
              onClick={onEnable}
            >
              {t('signupEnable')}
            </button>
          )}
        </div>
      ) : (
        <>
          {hasStarted && <p>{t('signupLateNotice')}</p>}
          {!hasStarted && isSignupApprovalOn(snapshot) && <p>{t('signupApprovalNotice')}</p>}
          <div className={classNames(styles, 'signup-code')}>
            <SignupCode link={link} tournamentName={snapshot.tournamentName} />
            <PairingLink link={link} label={t('signupLinkLabel')} />
          </div>
        </>
      )}
    </section>
  )
}
