import type { Refusal } from '../domain/selfReport/refusal'
import type { SendRefusal } from './playerApi'

/** Why a submission was given up without the tournament showing it. */
export type DropReason =
  | 'changed'
  | SendRefusal
  /** The organiser's app refused it. */
  | 'switchedOff'
  | 'notOpen'
  | 'invalidEntry'
  | 'staleEntry'
  | 'notAllowed'

/**
 * What the player is told for each reason of the organiser's state machine. Reasons that say the
 * match is no longer the one the player answered share the message "the match changed".
 */
const dropReasons: Record<Refusal, DropReason> = {
  'unknown-match': 'changed',
  'not-your-match': 'changed',
  disabled: 'switchedOff',
  locked: 'locked',
  'has-result': 'hasResult',
  'not-started': 'notOpen',
  'sides-unknown': 'notOpen',
  'invalid-entry': 'invalidEntry',
  'stale-entry': 'staleEntry',
  'not-allowed': 'notAllowed',
}

export const dropReasonOf = (refusal: Refusal): DropReason => dropReasons[refusal]
