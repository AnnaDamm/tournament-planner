import type { Match, SelfReportState } from '../types'

export type InboxOutcome = {
  /** Only handled events may be acknowledged; the host keeps the others. */
  isHandled: boolean
  /** The new section; unset when the event changes nothing. */
  selfReport?: SelfReportState
  /** A match both sides agreed on, to be stored like a score the organiser typed in. */
  result?: Match
}
