import { normalizeRating } from '../rating'
import type { TournamentSettings } from '../types'

/** The rating of a stored participant; a damaged one is dropped, not rejected. */
export const parseRatingField = (raw: unknown) => {
  const rating = normalizeRating(raw)
  return rating === undefined ? {} : { rating }
}

/** The rating direction when it is a known value; anything else falls back to the default. */
export const parseRatingDirectionSetting = (
  raw: unknown,
): Pick<TournamentSettings, 'ratingDirection'> =>
  raw === 'lowerBetter' || raw === 'higherBetter' ? { ratingDirection: raw } : {}
