import { processInboxEvent } from '../domain/selfReport/inboxEvents'
import type { SignupAnswer } from '../domain/selfReport/signupAnswer'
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

const ignoreAnswer: AnswerSignup = () => undefined

/**
 * Applies one event of the inbox to the open tournament; true when it may be acknowledged. A
 * sign-up is answered through `answer`.
 */
export const applyInboxEvent = (
  store: AppStore,
  { event, data }: SseEvent,
  answer: AnswerSignup = ignoreAnswer,
) => {
  // A score the organiser is still typing counts: it is stored first, and the report loses.
  if (event === 'report' || event === 'signup') {
    flushPendingCommits()
  }
  const incoming = { kind: event, data: parseData(data) }
  const now = new Date().toISOString()
  const outcome = processInboxEvent(store.getState().tournament, incoming, now)
  store.dispatch(applyInboxOutcome(outcome))
  // After the participant is in the store, so a phone never learns of a name that is not there.
  if (outcome.signup) {
    answer(outcome.signup.answer)
  }
  return outcome.isHandled
}
