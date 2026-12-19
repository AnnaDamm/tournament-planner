import type { PlayerRegistration } from '../../live/playerSession'
import { PhoneSignup } from './PhoneSignup'
import { SignupConfirmation } from './SignupConfirmation'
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
    return <SignupConfirmation name={signedUp.name} reportsEnabled={signedUp.reportsEnabled} />
  }
  const isSameTournament = registration?.tournamentId === tournamentId
  const currentName = isSameTournament ? registration.participantName : null
  return <PhoneSignup {...form} tournamentId={tournamentId} currentName={currentName} />
}
