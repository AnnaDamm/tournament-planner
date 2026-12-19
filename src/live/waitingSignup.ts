/** A phone that waits for the organiser forgets nothing when the page is reloaded. */
const storageKeyPrefix = 'tourny-signup-waiting'
// Before 5.1.0 was released, one entry served all tournaments; it is still read.
const legacyStorageKey = storageKeyPrefix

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

// One entry per tournament, so a tab of another tournament never deletes this one.
const keyOf = (tournamentId: string) => `${storageKeyPrefix}:${tournamentId}`

const readEntry = (storage: Storage, key: string): Waiting | null => {
  const parsed: unknown = JSON.parse(storage.getItem(key) ?? 'null')
  return isWaiting(parsed) ? parsed : null
}

/**
 * The sign-ups this phone is waiting for, one per tournament. A sign-up is stored when the host
 * takes it and cleared when the answer is final, so a reload resumes waiting instead of signing
 * up again.
 */
export const createWaitingSignup = (getStorage: () => Storage, now: () => number) => ({
  save: (tournamentId: string, signupId: string) => {
    try {
      const waiting: Waiting = { tournamentId, signupId, startedAt: now() }
      getStorage().setItem(keyOf(tournamentId), JSON.stringify(waiting))
    } catch {
      // Without storage a reload starts again; the host refuses a name that is taken.
    }
  },
  find: (tournamentId: string): string | null => {
    try {
      const storage = getStorage()
      const entry = readEntry(storage, keyOf(tournamentId)) ?? readEntry(storage, legacyStorageKey)
      if (!entry || entry.tournamentId !== tournamentId) {
        return null
      }
      return now() - entry.startedAt < rememberedMs ? entry.signupId : null
    } catch {
      return null
    }
  },
  clear: (tournamentId: string) => {
    try {
      const storage = getStorage()
      storage.removeItem(keyOf(tournamentId))
      if (readEntry(storage, legacyStorageKey)?.tournamentId === tournamentId) {
        storage.removeItem(legacyStorageKey)
      }
    } catch {
      // Nothing to clear without storage.
    }
  },
})

export type WaitingSignup = ReturnType<typeof createWaitingSignup>

export const waitingSignup = createWaitingSignup(() => window.localStorage, Date.now)
