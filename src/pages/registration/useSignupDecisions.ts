import { useState } from 'react'
import type { SignupAnswer } from '../../domain/selfReport/signupAnswer'
import type { SignupRefusal } from '../../domain/selfSignup'
import { t, tf, type MessageKey } from '../../i18n'
import type { OrganiserApi } from '../../live/organiserApi'
import { pendingSignups, type PendingSignup } from '../../live/pendingSignups'
import { acceptSignup, declineSignup } from '../../live/resolveSignup'
import { deliverSignupAnswer } from '../../live/signupAnswers'
import { useAppStore } from '../../storeHooks'

const reasonMessages: Partial<Record<SignupRefusal, MessageKey>> = {
  duplicate: 'pendingSignupReasonDuplicate',
  closed: 'pendingSignupReasonClosed',
  started: 'pendingSignupReasonStarted',
  disabled: 'pendingSignupReasonDisabled',
}

/** What the organiser reads after a decision: the person is in, or why they could not be. */
const describeAnswer = (name: string, answer: SignupAnswer | undefined) => {
  if (answer?.accepted) {
    return tf('pendingSignupAccepted', { name })
  }
  const refusal = answer && 'reason' in answer ? answer.reason : undefined
  const reasonKey = (refusal ? reasonMessages[refusal] : undefined) ?? 'pendingSignupReasonOther'
  return tf('pendingSignupNotAdded', { name, reason: t(reasonKey) })
}

/** Accepting or declining a sign-up: the answer goes to the host, which tells the waiting phone. */
export const useSignupDecisions = (api: Pick<OrganiserApi, 'answerSignup'>) => {
  const store = useAppStore()
  const [message, setMessage] = useState('')

  const finish = async (signup: PendingSignup, answer: SignupAnswer | undefined, text: string) => {
    pendingSignups.remove(signup.signupId)
    setMessage(text)
    if (!answer) {
      return
    }
    const delivered = await deliverSignupAnswer(api, answer)
    // The host has forgotten the sign-up, or cannot be reached: nobody waits for the answer.
    if (answer.accepted && (delivered === 'unknown' || delivered === 'failed')) {
      setMessage(tf('pendingSignupPhoneGone', { name: signup.name }))
    }
  }

  return {
    message,
    accept: (signup: PendingSignup) => {
      const answer = acceptSignup(store, signup)
      void finish(signup, answer, describeAnswer(signup.name, answer))
    },
    decline: (signup: PendingSignup) => {
      const text = tf('pendingSignupDeclined', { name: signup.name })
      void finish(signup, declineSignup(signup), text)
    },
  }
}
