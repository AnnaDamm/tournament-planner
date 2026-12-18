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
  signedUpName: string | null
}

/** The sign-up form of a scanned sign-up link, or the confirmation once it worked. */
export function SignupSection({ signedUpName, registration, tournamentId, ...form }: Props) {
  if (tournamentId === null) {
    return null
  }
  if (signedUpName) {
    return (
      <output className={classNames(styles, 'phone-notices')}>
        <p>{tf('phoneSignupDone', { name: signedUpName })}</p>
      </output>
    )
  }
  const isSameTournament = registration?.tournamentId === tournamentId
  const currentName = isSameTournament ? registration.participantName : null
  return <PhoneSignup {...form} tournamentId={tournamentId} currentName={currentName} />
}
