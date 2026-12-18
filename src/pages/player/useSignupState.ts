import { useState } from 'react'
import { forgetSignupTarget } from '../../live/pairingFragment'

/** What the page knows about the sign-up of this phone: whether it runs, and who it signed up. */
export const useSignupState = (onSignedUp: () => void) => {
  const [isSigningUp, setIsSigningUp] = useState(false)
  const [signedUpAs, setSignedUpAs] = useState<{ count: number; name: string } | null>(null)

  const handleSignedUp = (name: string) => {
    forgetSignupTarget(window.location, window.history)
    setSignedUpAs((previous) => ({ count: (previous?.count ?? 0) + 1, name }))
    onSignedUp()
  }

  return {
    isSigningUp,
    setIsSigningUp,
    signedUpName: signedUpAs?.name ?? null,
    /** Changes whenever a sign-up worked, so the connection starts over with the new key. */
    count: signedUpAs?.count ?? 0,
    handleSignedUp,
  }
}
