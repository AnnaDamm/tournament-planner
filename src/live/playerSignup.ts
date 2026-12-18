import type { PlayerApi } from './playerApi'
import type { PlayerRegistration } from './playerSession'
import { keepRegistration, type PairingServices } from './playerPairing'
import type { SignupFailure, SignupRequestBody } from './signupApi'

/** The host gives the organiser 45 s; the phone waits a little longer for the answer. */
const answerTimeoutMs = 55_000
const pollDelayMs = 800
const maxFailedPolls = 5

export type SignupServices = PairingServices & {
  api: Pick<PlayerApi, 'pair' | 'unpair' | 'startSignup' | 'signupStatus'>
  wait: (delayMs: number) => Promise<void>
  now: () => number
}

export type SignupResult =
  | { kind: 'registered'; isStored: boolean; participantName: string }
  // The id of a sign-up whose answer did not arrive in time: it may still be answered later.
  | { kind: SignupFailure; signupId?: string }

const registeredResult = (services: SignupServices, registration: PlayerRegistration) => {
  const isStored = keepRegistration(services, registration)
  return { kind: 'registered' as const, isStored, participantName: registration.participantName }
}

/** Waits until the organiser's browser has answered the sign-up. */
const awaitAnswer = async (services: SignupServices, signupId: string): Promise<SignupResult> => {
  const deadline = services.now() + answerTimeoutMs
  let failedPolls = 0
  while (services.now() < deadline) {
    const answer = await services.api.signupStatus(signupId)
    if (answer.kind === 'registered') {
      return registeredResult(services, answer.registration)
    }
    if (answer.kind === 'refused') {
      return answer.reason === 'timeout' ? { kind: 'timeout', signupId } : { kind: answer.reason }
    }
    failedPolls = answer.kind === 'pending' ? 0 : failedPolls + 1
    if (answer.kind === 'unknown' || failedPolls >= maxFailedPolls) {
      return { kind: answer.kind === 'unknown' ? 'timeout' : 'unreachable', signupId }
    }
    await services.wait(pollDelayMs)
  }
  return { kind: 'timeout', signupId }
}

/**
 * One more look at a sign-up that seemed to time out: the organiser's browser may have added the
 * person just in time, and the host keeps such an answer for a while. Null when there is none.
 */
export const checkLateSignup = async (
  services: SignupServices,
  signupId: string,
): Promise<SignupResult | null> => {
  const answer = await services.api.signupStatus(signupId)
  return answer.kind === 'registered' ? registeredResult(services, answer.registration) : null
}

/**
 * Signs the person up and pairs this phone with the new participant in one go: the host answers
 * with the registration as soon as the organiser's browser has added them.
 */
export const signUp = async (
  services: SignupServices,
  body: SignupRequestBody,
): Promise<SignupResult> => {
  const started = await services.api.startSignup(body)
  if (started.kind === 'refused') {
    return { kind: started.reason }
  }
  return awaitAnswer(services, started.signupId)
}
