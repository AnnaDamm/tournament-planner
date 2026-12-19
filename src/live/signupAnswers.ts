import type { SignupAnswer } from '../domain/selfReport/signupAnswer'
import type { OrganiserApi } from './organiserApi'

const maxAttempts = 3
const retryDelayMs = 1_000

const pause = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs))

/** What the host says about an answer, or that it could not be delivered. */
export type DeliveredAnswer = Awaited<ReturnType<OrganiserApi['answerSignup']>> | 'failed'

/**
 * Sends the answer to a sign-up to the host. The participant is already added, so a lost answer
 * would leave the phone waiting for nothing: a few attempts, then the phone gives up by itself.
 */
export const deliverSignupAnswer = async (
  api: Pick<OrganiserApi, 'answerSignup'>,
  answer: SignupAnswer,
  wait: (delayMs: number) => Promise<void> = pause,
): Promise<DeliveredAnswer> => {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await api.answerSignup(answer)
    } catch {
      if (attempt < maxAttempts) {
        await wait(retryDelayMs)
      }
    }
  }
  return 'failed'
}
