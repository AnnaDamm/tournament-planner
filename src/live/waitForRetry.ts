import { registrationStorageKey } from './playerSession'

/**
 * Waits for the delay, but not while the phone comes back from sleep, finds its network or another
 * tab changes the registrations.
 */
export const waitForRetry = (delayMs: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      window.removeEventListener('online', finish)
      window.removeEventListener('storage', finishWhenRegistrationsChange)
      document.removeEventListener('visibilitychange', finishWhenVisible)
      resolve()
    }
    const finishWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        finish()
      }
    }
    const finishWhenRegistrationsChange = (event: StorageEvent) => {
      if (event.key === registrationStorageKey) {
        finish()
      }
    }
    const timer = setTimeout(finish, delayMs)
    signal.addEventListener('abort', finish)
    window.addEventListener('online', finish)
    window.addEventListener('storage', finishWhenRegistrationsChange)
    document.addEventListener('visibilitychange', finishWhenVisible)
  })
