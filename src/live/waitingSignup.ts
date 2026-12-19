/** A phone that waits for the organiser forgets nothing when the page is reloaded. */
const storageKey = 'tourny-signup-waiting'

// The host keeps a sign-up an hour and its answer five minutes more.
const rememberedMs = 66 * 60_000

type Waiting = { tournamentId: string; signupId: string; startedAt: number }

const isWaiting = (value: unknown): value is Waiting => {
  const item = value as Partial<Waiting> | null
  return (
    typeof item?.tournamentId === 'string' &&
    typeof item.signupId === 'string' &&
    typeof item.startedAt === 'number'
  )
}

/**
 * The one sign-up this phone is waiting for. It is stored when the host takes the sign-up and
 * cleared when the answer is final, so a reload resumes waiting instead of signing up again.
 */
export const createWaitingSignup = (getStorage: () => Storage, now: () => number) => ({
  save: (tournamentId: string, signupId: string) => {
    try {
      const waiting: Waiting = { tournamentId, signupId, startedAt: now() }
      getStorage().setItem(storageKey, JSON.stringify(waiting))
    } catch {
      // Without storage a reload starts again; the host refuses a name that is taken.
    }
  },
  find: (tournamentId: string): string | null => {
    try {
      const parsed: unknown = JSON.parse(getStorage().getItem(storageKey) ?? 'null')
      if (!isWaiting(parsed) || parsed.tournamentId !== tournamentId) {
        return null
      }
      return now() - parsed.startedAt < rememberedMs ? parsed.signupId : null
    } catch {
      return null
    }
  },
  clear: () => {
    try {
      getStorage().removeItem(storageKey)
    } catch {
      // Nothing to clear without storage.
    }
  },
})

export type WaitingSignup = ReturnType<typeof createWaitingSignup>

export const waitingSignup = createWaitingSignup(() => window.localStorage, Date.now)
