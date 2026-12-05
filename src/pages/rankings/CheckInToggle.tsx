import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Check } from 'lucide-react'
import { tf } from '../../i18n'
import type { Participant } from '../../tournamentTypes'
import { toggleParticipantCheckIn } from '../../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { selectIsCheckInOpen } from '../../tournamentSelectors'

type Props = {
  player: Participant
}

/** The "present" toggle of one participant; only shown while check-in is open. */
export function CheckInToggle({ player }: Props) {
  const dispatch = useAppDispatch()
  const open = useAppSelector(selectIsCheckInOpen)
  if (!open || player.withdrawn) {
    return null
  }
  const label = tf('checkInPresent', { name: player.name })
  const checkedIn = Boolean(player.checkedIn)
  return (
    <button
      className={classNames(sharedStyles, styles, 'check-in-btn')}
      type="button"
      aria-pressed={checkedIn}
      aria-label={label}
      title={label}
      onClick={() => dispatch(toggleParticipantCheckIn(player.id))}
    >
      <Check size={16} aria-hidden="true" />
    </button>
  )
}
