import type { SignupEvent } from '../domain/selfReport/signupRequest'
import type { AcceptedSignups } from './acceptedSignups'
import type { AnswerSignup } from './applyInboxEvent'
import { defaultPendingLifetimeMs, type PendingSignups } from './pendingSignups'

export type HolderOptions = {
  list: PendingSignups
  accepted: AcceptedSignups
  now: () => number
}

/**
 * What happens with a sign-up that waits for the organiser's decision: one that was accepted
 * before (the answer was lost, or the page was reloaded) is answered again and adds nobody;
 * one whose time has run out is not shown; the others join the list until their time is up.
 * The time is counted from now, on the clock of this browser.
 */
export const createSignupHolder =
  ({ list, accepted, now }: HolderOptions) =>
  (signup: SignupEvent, tournamentId: string, answer: AnswerSignup) => {
    const before = accepted.find(signup.signupId)
    if (before) {
      answer(before)
      return
    }
    const { expiresInMs, ...rest } = signup
    const remainingMs = expiresInMs ?? defaultPendingLifetimeMs
    if (remainingMs > 0) {
      list.add({ ...rest, tournamentId, expiresAt: now() + remainingMs })
    }
  }
