import type { Match, Participant, SelfReportState } from '../types'
import type { SignupAnswer } from './signupAnswer'
import type { SignupEvent } from './signupRequest'

export type InboxOutcome = {
  /** Only handled events may be acknowledged; the host keeps the others. */
  isHandled: boolean
  /** The new section; unset when the event changes nothing. */
  selfReport?: SelfReportState
  /** A match both sides agreed on, to be stored like a score the organiser typed in. */
  result?: Match
  /** What a sign-up came to: the answer for the phone, and the participant to add if accepted. */
  signup?: { answer: SignupAnswer; participant?: Participant }
  /** A sign-up that waits for the organiser's decision; the host keeps it until it is answered. */
  heldSignup?: SignupEvent
}
