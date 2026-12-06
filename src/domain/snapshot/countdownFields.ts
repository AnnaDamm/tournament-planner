import type { TournamentSettings } from '../types'
import { isWholeNumberIn, MAX_MINUTES } from './shape'

/** The round time limit when it is a whole number of minutes; anything else means no limit. */
export const parseRoundTimeLimitSetting = (
  raw: unknown,
): Pick<TournamentSettings, 'roundTimeLimitMinutes'> =>
  isWholeNumberIn(raw, 1, MAX_MINUTES) ? { roundTimeLimitMinutes: raw } : {}

/** The extra minutes of a stored round; invalid ones are dropped, not rejected. */
export const parseRoundExtraMinutes = (raw: unknown) =>
  isWholeNumberIn(raw, 1, MAX_MINUTES) ? { extraMinutes: raw } : {}
