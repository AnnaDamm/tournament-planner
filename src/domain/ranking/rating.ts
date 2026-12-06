import { getStrength } from '../rating'
import type { TieBreaker } from './types'

/** The higher rating (or the lower one when that is better) ranks higher; unrated ranks last. */
export const ratingTieBreaker: TieBreaker = {
  id: 'rating',
  labelKey: 'tieBreakersRating',
  descriptionKey: 'tieBreakersRatingHelp',
  compute: (input) =>
    new Map(
      input.participants.map((player) => [
        player.id,
        getStrength(player.rating, input.ctx.ratingDirection),
      ]),
    ),
}
