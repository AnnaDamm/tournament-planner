import styles from './RegistrationPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useId, useRef } from 'react'
import { Check, X } from 'lucide-react'
import { t, tf } from '../../i18n'
import type { PendingSignup } from '../../live/pendingSignups'

type Props = {
  signups: readonly PendingSignup[]
  onAccept: (signup: PendingSignup) => void
  onDecline: (signup: PendingSignup) => void
}

/**
 * The sign-ups the organiser has not decided on yet, oldest first. The phones wait for the
 * answer, so the list stays on the page and is announced when it changes.
 */
export function PendingSignups({ signups, onAccept, onDecline }: Props) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  // The live region is the first element and is rendered in every case, so it is never mounted
  // anew when the first sign-up arrives; only then do screen readers announce the change.
  const announcement =
    signups.length > 0 ? tf('pendingSignupsTitle', { count: signups.length }) : ''
  const liveRegion = <output className={classNames(sharedStyles, 'sr-only')}>{announcement}</output>

  // The button disappears with the entry, so the focus moves on before it does. After the last
  // one the whole list disappears, and the page takes the focus.
  const decide = (decision: Props['onAccept'], signup: PendingSignup) => {
    if (signups.length > 1) {
      headingRef.current?.focus()
    }
    decision(signup)
  }

  if (signups.length === 0) {
    return <>{liveRegion}</>
  }

  return (
    <>
      {liveRegion}
      <section className={classNames(styles, 'pending-signups')} aria-labelledby={headingId}>
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>
          {tf('pendingSignupsTitle', { count: signups.length })}
        </h2>
        <p>{t('pendingSignupsHelp')}</p>
        <ul className={classNames(styles, 'registration-list')}>
          {signups.map((signup) => (
            <li key={signup.signupId} className={classNames(styles, 'registration-item')}>
              <div className={classNames(styles, 'registration-who')}>
                <b>{signup.name}</b>
                {signup.members.length > 0 && (
                  <small>
                    {tf('pendingSignupMembers', { members: signup.members.join(', ') })}
                  </small>
                )}
              </div>
              <div className={classNames(styles, 'registration-buttons')}>
                <button
                  type="button"
                  className={classNames(sharedStyles, 'button primary')}
                  aria-label={tf('pendingSignupAcceptFor', { name: signup.name })}
                  onClick={() => decide(onAccept, signup)}
                >
                  <Check size={16} aria-hidden="true" /> {t('pendingSignupAccept')}
                </button>
                <button
                  type="button"
                  className={classNames(sharedStyles, 'button ghost')}
                  aria-label={tf('pendingSignupDeclineFor', { name: signup.name })}
                  onClick={() => decide(onDecline, signup)}
                >
                  <X size={16} aria-hidden="true" /> {t('pendingSignupDecline')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
