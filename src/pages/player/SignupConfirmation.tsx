import styles from './PlayerPage.module.css'
import { classNames } from '../../styles/classNames'
import { useEffect, useRef } from 'react'
import { tf } from '../../i18n'

type Props = { name: string; reportsEnabled: boolean }

/** The confirmation of a sign-up. It takes the focus, because the form it replaces is gone. */
export function SignupConfirmation({ name, reportsEnabled }: Props) {
  const confirmationRef = useRef<HTMLOutputElement>(null)
  useEffect(() => {
    confirmationRef.current?.focus()
  }, [])
  // One message that fits: a phone that cannot report must not also be told it is connected.
  const message = reportsEnabled ? 'phoneSignupDone' : 'phoneSignupDoneNoReports'
  return (
    <output ref={confirmationRef} tabIndex={-1} className={classNames(styles, 'phone-notices')}>
      <p>{tf(message, { name })}</p>
    </output>
  )
}
