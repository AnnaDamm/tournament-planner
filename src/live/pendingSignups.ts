import type { SignupEvent } from '../domain/selfReport/signupRequest'

/** A sign-up that waits for the organiser's decision. */
export type PendingSignup = Omit<SignupEvent, 'expiresInMs'> & {
  tournamentId: string
  /**
   * When the host stops waiting for the answer, on the clock of this browser: the host only says
   * how long it still waits, because its clock may differ.
   */
  expiresAt: number
}

/** Used for events of a host that sends no time: the host keeps a waiting sign-up an hour. */
export const defaultPendingLifetimeMs = 60 * 60_000

/** The sign-ups that can still be answered: after that the phone has been told "no answer". */
export const isStillWaiting = (signup: PendingSignup, now: number) => signup.expiresAt > now

/**
 * The sign-ups the organiser has not decided on yet. They live in memory only: the host keeps
 * them in its inbox until they are answered, and sends them again whenever the organiser's
 * browser connects, so a reload loses nothing.
 */
export const createPendingSignups = () => {
  let items: readonly PendingSignup[] = []
  const listeners = new Set<() => void>()

  const replace = (next: readonly PendingSignup[]) => {
    items = next
    listeners.forEach((listener) => listener())
  }

  return {
    getAll: () => items,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** Remembers a sign-up; the host repeats events, so the same one is only kept once. */
    add: (pending: PendingSignup) => {
      if (items.some((item) => item.signupId === pending.signupId)) {
        return
      }
      replace([...items, pending])
    },
    remove: (signupId: string) => {
      replace(items.filter((item) => item.signupId !== signupId))
    },
    /** Forgets what can no longer be answered. */
    prune: (now: number) => {
      const fresh = items.filter((item) => isStillWaiting(item, now))
      if (fresh.length !== items.length) {
        replace(fresh)
      }
    },
    clear: () => {
      if (items.length > 0) {
        replace([])
      }
    },
  }
}

export type PendingSignups = ReturnType<typeof createPendingSignups>

/** The one list of this page; every connection to the host fills it again. */
export const pendingSignups = createPendingSignups()
