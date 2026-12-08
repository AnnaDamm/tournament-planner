/** Waits for the delay, but not while the phone comes back from sleep or finds its network. */
export const waitForRetry = (delayMs: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      window.removeEventListener('online', finish)
      document.removeEventListener('visibilitychange', finishWhenVisible)
      resolve()
    }
    const finishWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        finish()
      }
    }
    const timer = setTimeout(finish, delayMs)
    signal.addEventListener('abort', finish)
    window.addEventListener('online', finish)
    document.addEventListener('visibilitychange', finishWhenVisible)
  })
