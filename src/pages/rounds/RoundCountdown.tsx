import styles from './RoundCountdown.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Plus, Timer } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { t, tf } from '../../i18n'
import { formatCountdown, getRemainingMs } from '../../domain/schedule/roundCountdown'
import { extendRoundTime } from '../../tournamentCommands'
import { useAppDispatch, useAppSelector } from '../../storeHooks'
import { selectRoundTimeLimitMinutes } from '../../tournamentSelectors'
import type { Round } from '../../tournamentTypes'
import { useAnnouncedThreshold, useNow } from './useCountdownClock'

const EXTRA_MINUTES_STEP = 5

const announcementKeys = {
  fiveMinutes: 'roundCountdownFiveMinutes',
  oneMinute: 'roundCountdownOneMinute',
  expired: 'roundCountdownExpired',
} as const

type Props = {
  round: Round
  readOnly: boolean
  /** Only the current round shows its countdown. */
  isCurrent: boolean
}

/**
 * The time left in a started round. The timer itself is no live region (it would announce
 * every second); a separate polite region only speaks at five minutes, one minute and zero.
 * Large in the presenter (focus mode), compact elsewhere.
 */
export function RoundCountdown({ round, readOnly, isCurrent }: Props) {
  const dispatch = useAppDispatch()
  const limitMinutes = useAppSelector(selectRoundTimeLimitMinutes)
  const [searchParams] = useSearchParams()
  const large = readOnly && searchParams.get('focus') === '1'
  const active = isCurrent && limitMinutes !== undefined && Boolean(round.startedAt)
  const now = useNow(active)
  const remainingMs = getRemainingMs({ round, limitMinutes, now })
  const announced = useAnnouncedThreshold(remainingMs)
  if (!active || remainingMs === null) {
    return null
  }
  const expired = remainingMs <= 0
  const clock = formatCountdown(remainingMs)
  const stateClasses = `${large ? 'large' : ''} ${expired ? 'expired' : ''}`
  const addLabel = tf('roundAddTimeLabel', { minutes: EXTRA_MINUTES_STEP })

  return (
    <div className={classNames(sharedStyles, styles, `round-countdown ${stateClasses}`)}>
      <Timer size={large ? 40 : 16} aria-hidden="true" />
      <span
        role="timer"
        aria-label={t('roundCountdown')}
        className={classNames(sharedStyles, styles, 'countdown-time')}
      >
        {expired ? `${t('roundTimeExpired')} +${clock}` : clock}
      </span>
      {!readOnly && (
        <button
          className={classNames(sharedStyles, styles, 'button ghost')}
          type="button"
          aria-label={addLabel}
          title={addLabel}
          onClick={() => dispatch(extendRoundTime(round.number, EXTRA_MINUTES_STEP))}
        >
          <Plus size={14} aria-hidden="true" />{' '}
          {tf('roundAddTime', { minutes: EXTRA_MINUTES_STEP })}
        </button>
      )}
      <span className={classNames(sharedStyles, styles, 'sr-only')} aria-live="polite">
        {announced && tf(announcementKeys[announced], { number: round.number })}
      </span>
    </div>
  )
}
