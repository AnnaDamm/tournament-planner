import type { PlayerApi } from './playerApi'
import type { PlayerRegistration } from './playerSession'
import { keepRegistration, type PairingServices } from './playerPairing'
import type { SignupFailure, SignupRequestBody } from './signupApi'
import type { WaitingSignup } from './waitingSignup'

/** The host gives the organiser's browser 45 s; the phone waits a little longer for the answer. */
const answerTimeoutMs = 55_000
const pollDelayMs = 800
const maxFailedPolls = 5

/**
 * A person decides on some sign-ups, and the host keeps those for an hour. The phone waits a
 * little longer, polls less often and gives a short network outage more time.
 */
const approvalTimeoutMs = 65 * 60_000
const approvalPollDelayMs = 3_000
const maxFailedApprovalPolls = 20

export type SignupServices = PairingServices & {
  api: Pick<PlayerApi, 'pair' | 'unpair' | 'startSignup' | 'signupStatus'>
  wait: (delayMs: number) => Promise<void>
  now: () => number
  /** Remembers the sign-up that is waited for, so a reload can resume it. */
  waiting?: WaitingSignup
}

export type SignupResult =
  | { kind: 'registered'; isStored: boolean; participantName: string }
  // The id of a sign-up whose answer did not arrive in time: it may still be answered later.
  | { kind: SignupFailure; signupId?: string }

export type SignupHooks = {
  /** Called once, when it is clear that the organiser has to confirm the sign-up. */
  onAwaitingApproval?: () => void
  /** Stops waiting, for example because the page that waits is gone; the sign-up stays stored. */
  signal?: AbortSignal
}

/** Keeps the registration of this phone; the result says whether that worked. */
export const storeRegistration = (
  services: SignupServices,
  registration: PlayerRegistration,
): Extract<SignupResult, { kind: 'registered' }> => {
  const isStored = keepRegistration(services, registration)
  return { kind: 'registered', isStored, participantName: registration.participantName }
}

/** What waiting for the answer is like: how long, how often to ask, how many failures to bear. */
type Patience = { deadline: number; pollDelayMs: number; maxFailedPolls: number }

const normalPatience = (services: SignupServices): Patience => ({
  deadline: services.now() + answerTimeoutMs,
  pollDelayMs,
  maxFailedPolls,
})

const approvalPatience = (services: SignupServices): Patience => ({
  deadline: services.now() + approvalTimeoutMs,
  pollDelayMs: approvalPollDelayMs,
  maxFailedPolls: maxFailedApprovalPolls,
})

/** Waits until the organiser's browser has answered the sign-up. */
const awaitAnswer = async (
  services: SignupServices,
  signupId: string,
  { onAwaitingApproval, signal }: SignupHooks,
): Promise<SignupResult> => {
  let patience = normalPatience(services)
  let isAwaitingApproval = false
  let failedPolls = 0
  while (services.now() < patience.deadline && !signal?.aborted) {
    const answer = await services.api.signupStatus(signupId)
    if (answer.kind === 'registered') {
      return storeRegistration(services, answer.registration)
    }
    if (answer.kind === 'refused') {
      return answer.reason === 'timeout' ? { kind: 'timeout', signupId } : { kind: answer.reason }
    }
    if (answer.kind === 'pending' && answer.awaitsApproval && !isAwaitingApproval) {
      // No hurry: a person decides, so the usual limit of seconds would only give up too early.
      isAwaitingApproval = true
      patience = approvalPatience(services)
      onAwaitingApproval?.()
    }
    failedPolls = answer.kind === 'pending' ? 0 : failedPolls + 1
    if (answer.kind === 'unknown' || failedPolls >= patience.maxFailedPolls) {
      return { kind: answer.kind === 'unknown' ? 'timeout' : 'unreachable', signupId }
    }
    await services.wait(patience.pollDelayMs)
  }
  return { kind: 'timeout', signupId }
}

/**
 * One more look at a sign-up that seemed to time out: the organiser's browser may have added the
 * person just in time, and the host keeps such an answer for a while. Null when there is none.
 * Nothing is stored here: the caller does that once it knows the answer is still wanted, so a
 * late answer never replaces a registration that came in the meantime.
 */
export const checkLateSignup = async (
  services: SignupServices,
  signupId: string,
): Promise<PlayerRegistration | null> => {
  const answer = await services.api.signupStatus(signupId)
  return answer.kind === 'registered' ? answer.registration : null
}

/**
 * Signs the person up and pairs this phone with the new participant in one go: the host answers
 * with the registration as soon as the organiser's browser has added them.
 */
export const signUp = async (
  services: SignupServices,
  body: SignupRequestBody,
  hooks: SignupHooks = {},
): Promise<SignupResult> => {
  const started = await services.api.startSignup(body)
  if (started.kind === 'refused') {
    return { kind: started.reason }
  }
  services.waiting?.save(body.tournamentId, started.signupId)
  return waitForAnswer(services, body.tournamentId, started.signupId, hooks)
}

/**
 * Waits for the answer; once it is final, a reload has nothing left to resume. A phone that
 * could not reach the host keeps its sign-up: the host may still hold it, and a reload (perhaps
 * with a better connection) waits on. The remembered sign-up expires by itself.
 */
const waitForAnswer = async (
  services: SignupServices,
  tournamentId: string,
  signupId: string,
  hooks: SignupHooks,
) => {
  const result = await awaitAnswer(services, signupId, hooks)
  // A wait that was stopped has no answer; the next one (a reload) still needs the sign-up.
  if (result.kind !== 'unreachable' && !hooks.signal?.aborted) {
    services.waiting?.clear(tournamentId)
  }
  return result
}

/**
 * Takes up waiting for a sign-up that was started before the page was reloaded; null when this
 * phone is not waiting for one in this tournament.
 */
export const resumeSignup = (
  services: SignupServices,
  tournamentId: string,
  hooks: SignupHooks = {},
): Promise<SignupResult> | null => {
  const signupId = services.waiting?.find(tournamentId)
  return signupId ? waitForAnswer(services, tournamentId, signupId, hooks) : null
}
