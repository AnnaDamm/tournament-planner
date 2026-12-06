import type { RatingDirection } from './idTypes'
import type { Participant, TournamentSettings } from './types'

export type { RatingDirection }

export const MIN_RATING = 0
export const MAX_RATING = 10000

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** A rating within the sane range, rounded to two decimals; anything else is no rating. */
export const normalizeRating = (value: unknown): number | undefined => {
  if (!isFiniteNumber(value)) {
    return undefined
  }
  const clamped = Math.min(MAX_RATING, Math.max(MIN_RATING, value))
  return Math.round(clamped * 100) / 100
}

/** The number of rating text before it is clamped; undefined for empty or non-numeric text. */
export const parseRawRating = (text: string): number | undefined => {
  const trimmed = text.trim().replace(',', '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(trimmed)) {
    return undefined
  }
  return Number(trimmed)
}

/** Whether a valid rating text lies outside the sane range and is therefore clamped. */
export const isRatingClamped = (text: string): boolean => {
  const raw = parseRawRating(text)
  return raw !== undefined && (raw < MIN_RATING || raw > MAX_RATING)
}

/** A rating for display in the language of the page (decimal comma in German). */
export const formatRating = (rating: number, locale: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false }).format(rating)

/**
 * A rating typed or imported as text. Both "1850.5" and "1850,5" are accepted; empty or
 * non-numeric text is no rating.
 */
export const parseRatingText = (text: string): number | undefined => {
  const raw = parseRawRating(text)
  return raw === undefined ? undefined : normalizeRating(raw)
}

/** The direction of the settings; unset means that a higher rating is better. */
export const getRatingDirection = (
  settings: Pick<TournamentSettings, 'ratingDirection'>,
): RatingDirection => (settings.ratingDirection === 'lowerBetter' ? 'lowerBetter' : 'higherBetter')

/** The rating normalised so that a HIGHER value is always better; unrated is the worst. */
export const getStrength = (rating: number | undefined, direction: RatingDirection) => {
  if (rating === undefined) {
    return -Infinity
  }
  return direction === 'lowerBetter' ? -rating : rating
}

/**
 * The participants by rating, best first. Unrated participants follow in their old order, and
 * so do those with an equal rating (the sort is stable).
 */
export const sortByRating = (players: Participant[], direction: RatingDirection) => {
  const rated = players.filter((player) => player.rating !== undefined)
  const unrated = players.filter((player) => player.rating === undefined)
  const sorted = [...rated].sort(
    (first, second) => getStrength(second.rating, direction) - getStrength(first.rating, direction),
  )
  return [...sorted, ...unrated]
}
