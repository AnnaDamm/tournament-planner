import { useState } from 'react'
import { forgetSignupTarget } from '../../live/pairingFragment'

type SignedUp = { count: number; name: string; reportsEnabled: boolean; visit: number }

/** What the page knows about the sign-up of this phone: whether it runs, and who it signed up. */
export const useSignupState = (onSignedUp: () => void, visit: number) => {
  const [isSigningUp, setIsSigningUp] = useState(false)
  const [signedUpAs, setSignedUpAs] = useState<SignedUp | null>(null)

  const handleSignedUp = (name: string, reportsEnabled: boolean) => {
    forgetSignupTarget(window.location, window.history)
    setSignedUpAs((previous) => ({
      count: (previous?.count ?? 0) + 1,
      name,
      reportsEnabled,
      visit,
    }))
    onSignedUp()
  }

  // A newer sign-up link starts a new form: the confirmation belongs to the visit before.
  const isCurrent = signedUpAs?.visit === visit
  return {
    isSigningUp,
    setIsSigningUp,
    /** Who this phone signed up as during this visit, and whether it can report results. */
    signedUp: isCurrent ? signedUpAs : null,
    /** Changes whenever a sign-up worked, so the connection starts over with the new key. */
    count: signedUpAs?.count ?? 0,
    handleSignedUp,
  }
}
