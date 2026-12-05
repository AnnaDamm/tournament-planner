import styles from './RankingsPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import { checkInAllParticipants, resetCheckIn } from '../../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import {
  selectCheckInTotal,
  selectCheckedInCount,
  selectIsCheckInOpen,
} from '../../tournamentSelectors'

/** The check-in counter with the buttons to check in everyone or start over. */
export function CheckInBar() {
  const dispatch = useAppDispatch()
  const open = useAppSelector(selectIsCheckInOpen)
  const checkedIn = useAppSelector(selectCheckedInCount)
  const total = useAppSelector(selectCheckInTotal)
  if (!open) {
    return null
  }
  return (
    <div className={classNames(sharedStyles, styles, 'check-in-bar')}>
      <output aria-live="polite">{tf('checkInCount', { checkedIn, total })}</output>
      <button
        className={classNames(sharedStyles, styles, 'button ghost')}
        type="button"
        onClick={() => dispatch(checkInAllParticipants())}
      >
        {t('checkInAll')}
      </button>
      <button
        className={classNames(sharedStyles, styles, 'button ghost')}
        type="button"
        onClick={() => dispatch(resetCheckIn())}
      >
        {t('checkInReset')}
      </button>
    </div>
  )
}
