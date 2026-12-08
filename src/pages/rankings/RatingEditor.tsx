import { useRef, useState } from 'react'
import type { Participant } from '../../tournamentTypes'
import { setParticipantRating } from '../../tournamentCommands'
import { formatRating, parseRatingText } from '../../domain/rating'
import { locale, t } from '../../i18n'
import { useAppDispatch } from '../../storeHooks'
import { isImeComposing } from '../../shared/ime'

type Props = {
  player: Participant
}

const toDraft = (rating: number | undefined) =>
  rating === undefined ? '' : formatRating(rating, locale)

/**
 * The rating of one participant; an empty field means unrated. The parent remounts it with
 * key={rating}, so a changed rating (undo, import) shows up without syncing in an effect.
 */
export function RatingEditor({ player }: Props) {
  const dispatch = useAppDispatch()
  const [draft, setDraft] = useState(toDraft(player.rating))
  const cancelled = useRef(false)

  const commit = () => {
    if (cancelled.current) {
      cancelled.current = false
      setDraft(toDraft(player.rating))
      return
    }
    if (draft.trim() === '') {
      dispatch(setParticipantRating(player.id, undefined))
      return
    }
    const rating = parseRatingText(draft)
    // Text that is no number keeps the stored rating instead of silently clearing it.
    if (rating !== undefined && rating !== player.rating) {
      dispatch(setParticipantRating(player.id, rating))
    }
    setDraft(toDraft(rating ?? player.rating))
  }

  return (
    <input
      className="player-name-input rating-input"
      type="text"
      inputMode="decimal"
      value={draft}
      aria-label={`${t('ratingEdit')}: ${player.name}`}
      title={t('ratingEditHelp')}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (isImeComposing(event)) {
          return
        }
        if (event.key === 'Enter') {
          event.currentTarget.blur()
        }
        if (event.key === 'Escape') {
          cancelled.current = true
          event.currentTarget.blur()
        }
      }}
    />
  )
}
