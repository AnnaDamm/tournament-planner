import styles from './PlayerPage.module.css'
import { classNames } from '../../styles/classNames'
import { tf } from '../../i18n'
import type { PlayerRegistration } from '../../live/playerSession'
import { PhoneSignup } from './PhoneSignup'
import type { SignupFormProps } from './SignupForm'

type Props = Omit<SignupFormProps, 'currentName' | 'tournamentId'> & {
  /** The tournament of the scanned link; without one there is nothing to show. */
  tournamentId: string | null
  registration: PlayerRegistration | null
  signedUp: { name: string; reportsEnabled: boolean } | null
}

/** The sign-up form of a scanned sign-up link, or the confirmation once it worked. */
export function SignupSection({ signedUp, registration, tournamentId, ...form }: Props) {
  if (tournamentId === null) {
    return null
  }
  if (signedUp) {
    // One message that fits: a phone that cannot report must not also be told it is connected.
    const message = signedUp.reportsEnabled ? 'phoneSignupDone' : 'phoneSignupDoneNoReports'
    return (
      <output className={classNames(styles, 'phone-notices')}>
        <p>{tf(message, { name: signedUp.name })}</p>
      </output>
    )
  }
  const isSameTournament = registration?.tournamentId === tournamentId
  const currentName = isSameTournament ? registration.participantName : null
  return <PhoneSignup {...form} tournamentId={tournamentId} currentName={currentName} />
}
