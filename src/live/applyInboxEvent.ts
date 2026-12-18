import { processInboxEvent } from '../domain/selfReport/inboxEvents'
import type { SignupAnswer } from '../domain/selfReport/signupAnswer'
import type { SignupEvent } from '../domain/selfReport/signupRequest'
import { flushPendingCommits } from '../pendingCommits'
import type { AppStore } from '../store'
import { applyInboxOutcome } from '../tournamentCommands'
import type { SseEvent } from './sseReader'

const parseData = (data: string): unknown => {
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

/** Tells the host what became of a sign-up, so it can answer the waiting phone. */
export type AnswerSignup = (answer: SignupAnswer) => void

/** Keeps a sign-up that waits for the organiser's decision. */
export type HoldSignup = (signup: SignupEvent, tournamentId: string) => void

const ignoreAnswer: AnswerSignup = () => undefined
const ignoreHold: HoldSignup = () => undefined

/**
 * Applies one event of the inbox to the open tournament; true when it may be acknowledged. A
 * sign-up is answered through `answer`, or held through `hold` until the organiser decides.
 */
export const applyInboxEvent = (
  store: AppStore,
  { event, data }: SseEvent,
  answer: AnswerSignup = ignoreAnswer,
  hold: HoldSignup = ignoreHold,
) => {
  // A score the organiser is still typing counts: it is stored first, and the report loses.
  if (event === 'report' || event === 'signup') {
    flushPendingCommits()
  }
  const incoming = { kind: event, data: parseData(data) }
  const now = new Date().toISOString()
  const { tournament } = store.getState()
  const outcome = processInboxEvent(tournament, incoming, now)
  store.dispatch(applyInboxOutcome(outcome))
  // After the participant is in the store, so a phone never learns of a name that is not there.
  if (outcome.signup) {
    answer(outcome.signup.answer)
  }
  if (outcome.heldSignup) {
    hold(outcome.heldSignup, tournament.id)
  }
  return outcome.isHandled
}
