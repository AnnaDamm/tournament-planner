import type { PlayerApi } from './playerApi'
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
  { kind: 'registered'; isStored: boolean; participantName: string } | { kind: SignupFailure }

/** Waits until the organiser's browser has answered the sign-up. */
const awaitAnswer = async (services: SignupServices, signupId: string): Promise<SignupResult> => {
  const deadline = services.now() + answerTimeoutMs
  let failedPolls = 0
  while (services.now() < deadline) {
    const answer = await services.api.signupStatus(signupId)
    if (answer.kind === 'registered') {
      const { registration } = answer
      const isStored = keepRegistration(services, registration)
      return { kind: 'registered', isStored, participantName: registration.participantName }
    }
    if (answer.kind === 'refused') {
      return { kind: answer.reason }
    }
    failedPolls = answer.kind === 'pending' ? 0 : failedPolls + 1
    if (answer.kind === 'unknown' || failedPolls >= maxFailedPolls) {
      return { kind: answer.kind === 'unknown' ? 'timeout' : 'unreachable' }
    }
    await services.wait(pollDelayMs)
  }
  return { kind: 'timeout' }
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
