/**
 * Why the organiser's state machine did not accept a player action. The one list of the reason
 * codes: the machine, the private section and the phone's view all use it.
 */
export const REFUSAL_REASONS = [
  'unknown-match',
  'disabled',
  'not-your-match',
  'locked',
  'has-result',
  'not-started',
  'sides-unknown',
  'invalid-entry',
  /** The values the player agrees to are no longer the current ones. */
  'stale-entry',
  /** The action does not fit the state of the report or the side of the player. */
  'not-allowed',
] as const

export type Refusal = (typeof REFUSAL_REASONS)[number]

export const isRefusal = (value: unknown): value is Refusal =>
  REFUSAL_REASONS.some((reason) => reason === value)
