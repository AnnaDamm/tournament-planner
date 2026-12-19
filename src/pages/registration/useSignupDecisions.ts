import { useState } from 'react'
import type { SignupAnswer } from '../../domain/selfReport/signupAnswer'
import { tf } from '../../i18n'
import type { OrganiserApi } from '../../live/organiserApi'
import { pendingSignups, type PendingSignup } from '../../live/pendingSignups'
import { acceptSignup, declineSignup } from '../../live/resolveSignup'
import { deliverSignupAnswer } from '../../live/signupAnswers'
import { useAppStore } from '../../storeHooks'
import { describeAnswer, describeDelivery } from './signupDecisionMessages'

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
    // What the host did with the answer may change what the organiser should know.
    if (answer.accepted) {
      setMessage(describeDelivery(signup.name, delivered))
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
