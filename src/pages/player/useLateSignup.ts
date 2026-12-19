import { useEffect } from 'react'
import { checkLateSignup, storeRegistration, type SignupResult } from '../../live/playerSignup'
import type { PhoneServices } from './phoneServices'
import { getSignupServices } from './signupServices'

/** The host has given up after 45 s; a late answer is looked for once things have settled. */
const lateCheckDelayMs = 8000

/**
 * Looks once more for the answer of a sign-up that timed out, after a short while and whenever
 * the page becomes visible again (a phone that was locked in the meantime).
 */
export const useLateSignup = (
  services: PhoneServices,
  signupId: string | null,
  onFound: (result: Extract<SignupResult, { kind: 'registered' }>) => void,
) => {
  useEffect(() => {
    if (signupId === null) {
      return undefined
    }
    let isChecking = false
    let isDone = false
    const check = async () => {
      if (isChecking || isDone) {
        return
      }
      isChecking = true
      const signupServices = getSignupServices(services)
      const registration = await checkLateSignup(signupServices, signupId)
      isChecking = false
      // Stored only now: a registration that came in while the answer was on its way is newer.
      if (registration && !isDone) {
        isDone = true
        onFound(storeRegistration(signupServices, registration))
      }
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void check()
      }
    }
    const timer = setTimeout(() => void check(), lateCheckDelayMs)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      isDone = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
    // The services and the callback are stable for the life of the page.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [signupId])
}
