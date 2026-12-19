import type { SignupAnswer } from '../../domain/selfReport/signupAnswer'
import type { SignupRefusal } from '../../domain/selfSignup'
import { t, tf, type MessageKey } from '../../i18n'
import type { DeliveredAnswer } from '../../live/signupAnswers'

const reasonMessages: Partial<Record<SignupRefusal, MessageKey>> = {
  duplicate: 'pendingSignupReasonDuplicate',
  closed: 'pendingSignupReasonClosed',
  started: 'pendingSignupReasonStarted',
  disabled: 'pendingSignupReasonDisabled',
}

/** What the organiser reads right after a decision: the person is in, or why they could not be. */
export const describeAnswer = (name: string, answer: SignupAnswer | undefined) => {
  if (answer?.accepted) {
    return tf('pendingSignupAccepted', { name })
  }
  const refusal = answer && 'reason' in answer ? answer.reason : undefined
  const reasonKey = (refusal ? reasonMessages[refusal] : undefined) ?? 'pendingSignupReasonOther'
  return tf('pendingSignupNotAdded', { name, reason: t(reasonKey) })
}

/**
 * What the organiser reads once the host has said what became of an accepted person: the plain
 * message when the phone has been told, or the honest one when it has not.
 */
export const describeDelivery = (name: string, delivered: DeliveredAnswer) => {
  if (delivered === 'late') {
    return tf('pendingSignupLate', { name })
  }
  if (delivered === 'ignored') {
    return tf('pendingSignupAlreadyAnswered', { name })
  }
  if (delivered === 'unknown' || delivered === 'failed') {
    return tf('pendingSignupPhoneGone', { name })
  }
  return tf('pendingSignupAccepted', { name })
}
