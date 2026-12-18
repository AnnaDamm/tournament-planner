import type { SignupAnswer } from '../domain/selfReport/signupAnswer'
import type { OrganiserApi } from './organiserApi'

const maxAttempts = 3
const retryDelayMs = 1_000

const pause = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs))

/**
 * Sends the answer to a sign-up to the host. The participant is already added, so a lost answer
 * would leave the phone waiting for nothing: a few attempts, then the phone gives up by itself.
 */
export const deliverSignupAnswer = async (
  api: Pick<OrganiserApi, 'answerSignup'>,
  answer: SignupAnswer,
  wait: (delayMs: number) => Promise<void> = pause,
) => {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await api.answerSignup(answer)
      return true
    } catch {
      if (attempt < maxAttempts) {
        await wait(retryDelayMs)
      }
    }
  }
  return false
}
