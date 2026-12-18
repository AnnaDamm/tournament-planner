import styles from './PlayerPage.module.css'
import { classNames } from '../../styles/classNames'
import { useId } from 'react'
import { t, tf } from '../../i18n'
import { SignupForm, type SignupFormProps } from './SignupForm'
import { useSignupInfo } from './useSignupInfo'

/** The page of a sign-up link: name field (and members of a team) instead of a pairing code. */
export function PhoneSignup(props: SignupFormProps) {
  const state = useSignupInfo(props.services)
  const headingId = useId()
  if (state.kind !== 'info') {
    return <p className={classNames(styles, 'phone-hint')}>{t('phoneSignupLoading')}</p>
  }
  const { info } = state
  if (info.tournamentId !== props.tournamentId) {
    return <p role="alert">{t('phoneSignupFailOtherTournament')}</p>
  }
  const closedReason = info.status === 'open' ? null : info.status
  const closedMessage =
    closedReason === 'started' ? 'phoneSignupFailStarted' : 'phoneSignupFailDisabled'
  return (
    <section className={classNames(styles, 'phone-signup-section')} aria-labelledby={headingId}>
      <h2 id={headingId}>{tf('phoneSignupTitle', { tournament: info.tournamentName })}</h2>
      {closedReason ? (
        <p role="alert">{t(closedMessage)}</p>
      ) : (
        <SignupForm {...props} info={info} />
      )}
    </section>
  )
}
