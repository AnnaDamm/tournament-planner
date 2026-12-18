import { handleSignup } from '../domain/selfReport/signupEvent'
import type { SignupAnswer } from '../domain/selfReport/signupAnswer'
import { flushPendingCommits } from '../pendingCommits'
import type { AppStore } from '../store'
import { applyInboxOutcome } from '../tournamentCommands'
import type { PendingSignup } from './pendingSignups'

/**
 * The organiser says yes: the person is added like by "Add participants" and the answer for the
 * phone is returned. The rules are checked again, because the tournament may have changed while
 * the sign-up waited (the name may be taken by now, or the bracket built); then nobody is
 * added and the answer is the refusal.
 */
export const acceptSignup = (store: AppStore, pending: PendingSignup): SignupAnswer | undefined => {
  // What the organiser is typing counts first, like for a sign-up that is added at once.
  flushPendingCommits()
  const outcome = handleSignup(store.getState().tournament, pending, { isApproved: true })
  store.dispatch(applyInboxOutcome(outcome))
  return outcome.signup?.answer
}

/** The organiser says no; the phone is told in a friendly way. */
export const declineSignup = (pending: PendingSignup): SignupAnswer => ({
  signupId: pending.signupId,
  accepted: false,
  reason: 'declined',
})
