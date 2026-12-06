import { useEffect, useState } from 'react'
import type { Participant } from '../../tournamentTypes'
import { setParticipantRating } from '../../tournamentCommands'
import { MAX_RATING, MIN_RATING, parseRatingText } from '../../domain/rating'
import { t } from '../../i18n'
import { useAppDispatch } from '../../storeHooks'

type Props = {
  player: Participant
}

const toDraft = (rating: number | undefined) => (rating === undefined ? '' : String(rating))

/** The rating of one participant as a number field; an empty field means unrated. */
export function RatingEditor({ player }: Props) {
  const dispatch = useAppDispatch()
  const [draft, setDraft] = useState(toDraft(player.rating))

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setDraft(toDraft(player.rating))
  }, [player.rating])

  const commit = () => {
    const rating = parseRatingText(draft)
    if (rating !== player.rating) {
      dispatch(setParticipantRating(player.id, rating))
    }
    // An invalid entry is dropped: show what is stored.
    setDraft(toDraft(rating))
  }

  return (
    <input
      className="player-name-input rating-input"
      type="number"
      inputMode="decimal"
      step="any"
      min={MIN_RATING}
      max={MAX_RATING}
      value={draft}
      aria-label={`${t('ratingEdit')}: ${player.name}`}
      title={t('ratingEditHelp')}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.currentTarget.blur()
        }
        if (event.key === 'Escape') {
          setDraft(toDraft(player.rating))
          event.currentTarget.blur()
        }
      }}
    />
  )
}
